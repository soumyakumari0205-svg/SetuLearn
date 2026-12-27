import type { IEPWord, VoiceSample } from '../db/schema';

export interface WordMatchScore {
  wordId: string;
  wordLabel: string;
  distance: number;
  confidence: number; // 0..1
  sampleCount: number;
}

export interface MatchResult {
  decision: 'matched' | 'unsure' | 'no-match';
  predictedWordId?: string;
  confidence: number; // 0..1
  margin: number; // difference between top-1 and top-2 confidence
  ranked: WordMatchScore[];
  reason: string;
}

export interface MatchConfig {
  matchThreshold: number; // e.g. 0.68
  marginThreshold: number; // e.g. 0.06
  expectedWordId?: string; // if known during guided Talk & Do round
}

export interface SimilarWordWarning {
  wordAId: string;
  wordBId: string;
  wordALabel: string;
  wordBLabel: string;
  similarity: number; // 0..1
}

export interface ThresholdEvaluation {
  threshold: number;
  totalSamples: number;
  acceptedCorrect: number;
  acceptedWrong: number;
  unsureCount: number;
  agreementPct: number; // pilot target >= 80%
  wrongAcceptedPct: number; // pilot target < 10%
  unsurePct: number;
}

/**
 * Pluggable matcher interface so a future FastAPI wav2vec 2.0 / HuBERT backend
 * can replace the local browser MFCC-DTW engine without changing the UI.
 */
export interface VoiceMatcher {
  name: string;
  match: (
    queryFeatures: number[][],
    samples: VoiceSample[],
    words: IEPWord[],
    config: MatchConfig,
  ) => MatchResult;
}

function frameDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return Infinity;
  let sumSq = 0;
  for (let i = 0; i < len; i++) {
    const diff = a[i] - b[i];
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq / len);
}

/**
 * Normalized Dynamic Time Warping distance with a Sakoe-Chiba band constraint.
 * Handles variable speaking speed while staying very fast on tablets.
 */
export function dtwDistance(seqA: number[][], seqB: number[][]): number {
  const n = seqA.length;
  const m = seqB.length;
  if (n === 0 || m === 0) return Infinity;

  const band = Math.max(8, Math.ceil(Math.max(n, m) * 0.35), Math.abs(n - m) + 2);
  const INF = 1e9;

  // Rolling two-row DP array for minimal memory allocations
  let prev = new Float64Array(m + 1).fill(INF);
  let curr = new Float64Array(m + 1).fill(INF);
  prev[0] = 0;

  for (let i = 1; i <= n; i++) {
    curr.fill(INF);
    const jStart = Math.max(1, i - band);
    const jEnd = Math.min(m, i + band);
    for (let j = jStart; j <= jEnd; j++) {
      const cost = frameDistance(seqA[i - 1], seqB[j - 1]);
      const bestPrev = Math.min(prev[j], curr[j - 1], prev[j - 1]);
      curr[j] = cost + bestPrev;
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[m] / (n + m);
}

/**
 * Map normalized DTW distance to an intuitive 0..1 similarity confidence score.
 * Scale tuned for scaled 12-dim MFCC + centered log-energy vectors.
 */
export function distanceToConfidence(distance: number): number {
  if (!Number.isFinite(distance)) return 0;
  const scale = 1.1;
  const conf = Math.exp(-distance / scale);
  return Math.max(0, Math.min(1, Math.round(conf * 1000) / 1000));
}

function scoreWordSamples(queryFeatures: number[][], wordSamples: VoiceSample[]): {
  distance: number;
  confidence: number;
} {
  const distances = wordSamples
    .filter((s) => s.features && s.features.length > 0)
    .map((s) => dtwDistance(queryFeatures, s.features))
    .filter((d) => Number.isFinite(d))
    .sort((a, b) => a - b);

  if (distances.length === 0) {
    return { distance: Infinity, confidence: 0 };
  }

  // Blend best match (65%) and second-best (35%) when >= 2 samples exist
  // for resilience against one noisy recording.
  const effectiveDist =
    distances.length >= 2
      ? distances[0] * 0.65 + distances[1] * 0.35
      : distances[0];

  return {
    distance: effectiveDist,
    confidence: distanceToConfidence(effectiveDist),
  };
}

/**
 * Prototype-based matching against this child's stored word samples (no retraining needed).
 * Implements the "Unsure" rule: rejects matches below the child's threshold or with
 * a narrow gap between top two words so the app avoids praising wrong answers.
 */
export function matchAgainstPrototypes(
  queryFeatures: number[][],
  samples: VoiceSample[],
  words: IEPWord[],
  config: MatchConfig,
): MatchResult {
  const activeWords = words.filter((w) => w.active);

  if (queryFeatures.length === 0) {
    return {
      decision: 'unsure',
      confidence: 0,
      margin: 0,
      ranked: [],
      reason: 'Recording was too quiet or short. Ask the teacher to check.',
    };
  }

  const samplesByWord = new Map<string, VoiceSample[]>();
  for (const s of samples) {
    if (!s.features || s.features.length === 0) continue;
    const arr = samplesByWord.get(s.wordId) ?? [];
    arr.push(s);
    samplesByWord.set(s.wordId, arr);
  }

  const ranked: WordMatchScore[] = [];
  for (const word of activeWords) {
    const wordSamples = samplesByWord.get(word.id) ?? [];
    if (wordSamples.length === 0) continue;
    const scored = scoreWordSamples(queryFeatures, wordSamples);
    ranked.push({
      wordId: word.id,
      wordLabel: word.homeWord || word.word,
      distance: scored.distance,
      confidence: scored.confidence,
      sampleCount: wordSamples.length,
    });
  }

  ranked.sort((a, b) => b.confidence - a.confidence);

  if (ranked.length === 0) {
    return {
      decision: 'no-match',
      confidence: 0,
      margin: 0,
      ranked: [],
      reason: 'No voice samples recorded yet for this child. Teacher can tap to confirm.',
    };
  }

  const top = ranked[0];
  const second = ranked[1];
  const margin = second ? Math.max(0, top.confidence - second.confidence) : 1;

  // Below child's personal threshold -> unsure
  if (top.confidence < config.matchThreshold) {
    return {
      decision: 'unsure',
      predictedWordId: top.wordId,
      confidence: top.confidence,
      margin,
      ranked,
      reason: `Confidence (${Math.round(top.confidence * 100)}%) is below threshold (${Math.round(
        config.matchThreshold * 100,
      )}%).`,
    };
  }

  // Ambiguous tie between two words -> unsure
  if (second && margin < config.marginThreshold) {
    return {
      decision: 'unsure',
      predictedWordId: top.wordId,
      confidence: top.confidence,
      margin,
      ranked,
      reason: `Close match between "${top.wordLabel}" and "${second.wordLabel}".`,
    };
  }

  // If Talk & Do expects a specific target word and the top prediction is another word -> unsure
  if (config.expectedWordId && top.wordId !== config.expectedWordId) {
    return {
      decision: 'unsure',
      predictedWordId: top.wordId,
      confidence: top.confidence,
      margin,
      ranked,
      reason: `Sounded closer to "${top.wordLabel}" — teacher please confirm.`,
    };
  }

  return {
    decision: 'matched',
    predictedWordId: top.wordId,
    confidence: top.confidence,
    margin,
    ranked,
    reason: `Matched "${top.wordLabel}" (${Math.round(top.confidence * 100)}%).`,
  };
}

export const localPrototypeVoiceMatcher: VoiceMatcher = {
  name: 'SwaraSetu Local Prototype Matcher (MFCC + DTW)',
  match: matchAgainstPrototypes,
};

/**
 * Detect pairs of words whose stored samples sound too similar to each other.
 * Helps teachers keep confusing word pairs out of the same activity.
 */
export function findSimilarWordPairs(
  samples: VoiceSample[],
  words: IEPWord[],
  warnSimilarity = 0.72,
): SimilarWordWarning[] {
  const byWord = new Map<string, VoiceSample[]>();
  for (const s of samples) {
    if (!s.features || s.features.length === 0) continue;
    const arr = byWord.get(s.wordId) ?? [];
    arr.push(s);
    byWord.set(s.wordId, arr);
  }

  const eligibleWords = words.filter((w) => (byWord.get(w.id)?.length ?? 0) > 0);
  const warnings: SimilarWordWarning[] = [];

  for (let i = 0; i < eligibleWords.length; i++) {
    for (let j = i + 1; j < eligibleWords.length; j++) {
      const a = eligibleWords[i];
      const b = eligibleWords[j];
      const sA = byWord.get(a.id) ?? [];
      const sB = byWord.get(b.id) ?? [];

      let totalSim = 0;
      let count = 0;
      for (const xa of sA) {
        for (const xb of sB) {
          const dist = dtwDistance(xa.features, xb.features);
          totalSim += distanceToConfidence(dist);
          count++;
        }
      }
      if (count === 0) continue;
      const avgSim = totalSim / count;
      if (avgSim >= warnSimilarity) {
        warnings.push({
          wordAId: a.id,
          wordBId: b.id,
          wordALabel: a.homeWord || a.word,
          wordBLabel: b.homeWord || b.word,
          similarity: Math.round(avgSim * 100) / 100,
        });
      }
    }
  }

  return warnings.sort((a, b) => b.similarity - a.similarity);
}

/**
 * Leave-one-sample-out evaluation to help teachers pick the right "Unsure" threshold
 * and check the pilot target (>=80% agreement, <10% wrong accepted).
 */
export function evaluateThreshold(
  samples: VoiceSample[],
  words: IEPWord[],
  matchThreshold: number,
  marginThreshold = 0.06,
): ThresholdEvaluation {
  const valid = samples.filter((s) => s.features && s.features.length > 0);
  if (valid.length < 2) {
    return {
      threshold: matchThreshold,
      totalSamples: valid.length,
      acceptedCorrect: 0,
      acceptedWrong: 0,
      unsureCount: 0,
      agreementPct: 0,
      wrongAcceptedPct: 0,
      unsurePct: 0,
    };
  }

  let acceptedCorrect = 0;
  let acceptedWrong = 0;
  let unsureCount = 0;

  for (const heldOut of valid) {
    const others = valid.filter((s) => s.id !== heldOut.id);
    // Require at least one other sample for the same word to score meaningfully
    const hasSameWord = others.some((s) => s.wordId === heldOut.wordId);
    if (!hasSameWord) continue;

    const result = matchAgainstPrototypes(heldOut.features, others, words, {
      matchThreshold,
      marginThreshold,
    });

    if (result.decision === 'matched') {
      if (result.predictedWordId === heldOut.wordId) acceptedCorrect++;
      else acceptedWrong++;
    } else {
      unsureCount++;
    }
  }

  const total = acceptedCorrect + acceptedWrong + unsureCount;
  if (total === 0) {
    return {
      threshold: matchThreshold,
      totalSamples: valid.length,
      acceptedCorrect: 0,
      acceptedWrong: 0,
      unsureCount: 0,
      agreementPct: 0,
      wrongAcceptedPct: 0,
      unsurePct: 0,
    };
  }

  return {
    threshold: matchThreshold,
    totalSamples: total,
    acceptedCorrect,
    acceptedWrong,
    unsureCount,
    agreementPct: Math.round((acceptedCorrect / total) * 100),
    wrongAcceptedPct: Math.round((acceptedWrong / total) * 100),
    unsurePct: Math.round((unsureCount / total) * 100),
  };
}
