import { describe, expect, it } from 'vitest';
import {
  extractAcousticFeatures,
  TARGET_SAMPLE_RATE,
  trimSilence,
} from '../audio';
import {
  dtwDistance,
  evaluateThreshold,
  findSimilarWordPairs,
  matchAgainstPrototypes,
} from '../voiceMatcher';
import { draftLessonFromGoal } from '../lessonHelper';
import { buildProgressCsv, computeGoalMetrics } from '../export';
import type {
  CarryOverLog,
  ChildVoiceSettings,
  IEPWord,
  PracticeAttempt,
  VoiceSample,
} from '../../db/schema';

function makeSine(freqHz: number, durationSec: number, sampleRate = TARGET_SAMPLE_RATE): Float32Array {
  const len = Math.round(durationSec * sampleRate);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = 0.5 * Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
  }
  return out;
}

function makeWord(id: string, word: string, homeWord: string): IEPWord {
  return {
    id,
    childId: 'c1',
    word,
    homeWord,
    translations: { en: word, hi: homeWord, kn: homeWord },
    responseTemplate: '{home}! Ravi wants {word}.',
    actionType: 'water',
    category: 'objects',
    goalLabel: 'Ask for basic needs',
    active: true,
    createdAt: 1,
    updatedAt: 1,
  };
}

function makeSample(id: string, wordId: string, features: number[][]): VoiceSample {
  return {
    id,
    childId: 'c1',
    wordId,
    audioBlob: new Blob([], { type: 'audio/webm' }),
    trimmedDurationMs: 500,
    features,
    dayLabel: 'Day 1',
    source: 'training',
    createdAt: 1,
  };
}

describe('audio silence trimming and feature extraction', () => {
  it('trims leading and trailing silence while retaining padding', () => {
    const sr = TARGET_SAMPLE_RATE;
    const silence = new Float32Array(sr * 0.5); // 500ms silence
    const speech = makeSine(440, 0.3, sr); // 300ms tone
    const combined = new Float32Array(silence.length * 2 + speech.length);
    combined.set(speech, silence.length);

    const res = trimSilence(combined, sr);
    expect(res.durationMs).toBeGreaterThanOrEqual(300);
    expect(res.durationMs).toBeLessThan(650);
    expect(res.trimmedStartMs).toBeGreaterThan(250);
    expect(res.trimmedEndMs).toBeGreaterThan(250);
  });

  it('extracts 13-dim MFCC+energy frames capped at 80 frames', () => {
    const tone = makeSine(320, 1.5, TARGET_SAMPLE_RATE);
    const features = extractAcousticFeatures(tone, TARGET_SAMPLE_RATE);
    expect(features.length).toBeGreaterThan(0);
    expect(features.length).toBeLessThanOrEqual(80);
    expect(features[0].length).toBe(13);
  });
});

describe('prototype-based DTW voice matching', () => {
  const waterWord = makeWord('w_water', 'Water', 'Neeru');
  const busWord = makeWord('w_bus', 'Bus', 'Bus');
  const words = [waterWord, busWord];

  const waterF1 = extractAcousticFeatures(makeSine(300, 0.4), TARGET_SAMPLE_RATE);
  const waterF2 = extractAcousticFeatures(makeSine(310, 0.42), TARGET_SAMPLE_RATE);
  const busF1 = extractAcousticFeatures(makeSine(950, 0.4), TARGET_SAMPLE_RATE);
  const busF2 = extractAcousticFeatures(makeSine(980, 0.44), TARGET_SAMPLE_RATE);

  const samples = [
    makeSample('s1', 'w_water', waterF1),
    makeSample('s2', 'w_water', waterF2),
    makeSample('s3', 'w_bus', busF1),
    makeSample('s4', 'w_bus', busF2),
  ];

  it('gives much smaller DTW distance for same-word sounds than different words', () => {
    const same = dtwDistance(waterF1, waterF2);
    const diff = dtwDistance(waterF1, busF1);
    expect(same).toBeLessThan(diff);
  });

  it('matches a close utterance above threshold', () => {
    const query = extractAcousticFeatures(makeSine(305, 0.41), TARGET_SAMPLE_RATE);
    const res = matchAgainstPrototypes(query, samples, words, {
      matchThreshold: 0.65,
      marginThreshold: 0.05,
      expectedWordId: 'w_water',
    });
    expect(res.decision).toBe('matched');
    expect(res.predictedWordId).toBe('w_water');
  });

  it('returns unsure when confidence is below threshold', () => {
    const query = extractAcousticFeatures(makeSine(600, 0.4), TARGET_SAMPLE_RATE);
    const res = matchAgainstPrototypes(query, samples, words, {
      matchThreshold: 0.99,
      marginThreshold: 0.05,
    });
    expect(res.decision).toBe('unsure');
  });

  it('returns unsure when expected word does not match top prediction', () => {
    const query = extractAcousticFeatures(makeSine(960, 0.41), TARGET_SAMPLE_RATE);
    const res = matchAgainstPrototypes(query, samples, words, {
      matchThreshold: 0.5,
      marginThreshold: 0.02,
      expectedWordId: 'w_water',
    });
    expect(res.decision).toBe('unsure');
    expect(res.predictedWordId).toBe('w_bus');
  });

  it('returns no-match when child has no recorded samples yet', () => {
    const res = matchAgainstPrototypes(waterF1, [], words, {
      matchThreshold: 0.68,
      marginThreshold: 0.06,
    });
    expect(res.decision).toBe('no-match');
  });

  it('warns on similar-sounding word pairs', () => {
    const twinSamples = [
      makeSample('t1', 'w_water', waterF1),
      makeSample('t2', 'w_bus', waterF2),
    ];
    const warnings = findSimilarWordPairs(twinSamples, words, 0.7);
    expect(warnings.length).toBe(1);
    expect(warnings[0].wordALabel).toBe('Neeru');
  });

  it('computes leave-one-out threshold evaluation metrics', () => {
    const evalRes = evaluateThreshold(samples, words, 0.6, 0.05);
    expect(evalRes.totalSamples).toBe(4);
    expect(evalRes.agreementPct).toBeGreaterThanOrEqual(80);
    expect(evalRes.wrongAcceptedPct).toBeLessThan(10);
  });
});

describe('lesson helper and IEP export', () => {
  const words = [makeWord('w1', 'Water', 'Neeru'), makeWord('w2', 'Bus', 'Bus')];

  it('drafts an unapproved water activity linked to existing IEP word IDs', () => {
    const draft = draftLessonFromGoal('c1', 'Ask for water during lunch break', words, 'kn');
    expect(draft.approved).toBe(false);
    expect(draft.actionType).toBe('water');
    expect(draft.wordIds).toContain('w1');
  });

  it('computes pilot metrics and exports pseudonymized CSV', () => {
    const attempts: PracticeAttempt[] = [
      {
        id: 'a1',
        childId: 'c1',
        wordId: 'w1',
        sessionId: 's1',
        inputMode: 'speech',
        appPredictionWordId: 'w1',
        appConfidence: 0.85,
        appDecision: 'matched',
        teacherDecision: 'understood',
        promptUsed: 'none',
        tryNumber: 1,
        savedAsSample: false,
        timestamp: 1000,
      },
      {
        id: 'a2',
        childId: 'c1',
        wordId: 'w1',
        sessionId: 's1',
        inputMode: 'speech',
        appPredictionWordId: 'w1',
        appConfidence: 0.55,
        appDecision: 'unsure',
        teacherDecision: 'try-again',
        promptUsed: 'audio',
        tryNumber: 1,
        savedAsSample: false,
        timestamp: 2000,
      },
    ];
    const carry: CarryOverLog[] = [
      {
        id: 'co1',
        childId: 'c1',
        wordId: 'w1',
        setting: 'home',
        notedBy: 'parent',
        note: 'Asked for water at dinner',
        timestamp: 3000,
      },
    ];
    const settings: ChildVoiceSettings = {
      childId: 'c1',
      studentCode: 'S-01',
      matchThreshold: 0.68,
      marginThreshold: 0.06,
      consentSigned: true,
      researchAudioAllowed: false,
      updatedAt: 1000,
    };

    const metrics = computeGoalMetrics(words, attempts, carry, [
      {
        id: 's1',
        childId: 'c1',
        activityTitle: 'Talk and Do',
        startedAt: 1000,
        recordTimeMinutes: 1.5,
        assentGiven: true,
        stoppedByChild: false,
        attemptCount: 2,
      },
    ]);

    expect(metrics.agreementPct).toBe(100);
    expect(metrics.wrongAcceptedPct).toBe(0);
    expect(metrics.unpromptedWordCount).toBe(1);
    expect(metrics.carryOverWordCount).toBe(1);
    expect(metrics.avgRecordMinutes).toBe(1.5);

    const csv = buildProgressCsv(settings, metrics);
    expect(csv).toContain('S-01');
    expect(csv).toContain('Neeru');
    expect(csv).toContain('App-Teacher Agreement %');
  });
});
