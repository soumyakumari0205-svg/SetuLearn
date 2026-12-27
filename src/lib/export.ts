import type {
  CarryOverLog,
  ChildVoiceSettings,
  IEPWord,
  PracticeAttempt,
  PracticeSessionLog,
} from '../db/schema';

export interface WordProgressRow {
  wordId: string;
  word: string;
  homeWord: string;
  goalLabel: string;
  totalAttempts: number;
  speechAttempts: number;
  touchAttempts: number;
  understoodCount: number;
  tryAgainCount: number;
  unpromptedCount: number;
  promptsNeededCount: number;
  successRatePct: number;
  carryOverCount: number;
  lastPracticed?: number;
}

export interface GoalMetricsSummary {
  totalAttempts: number;
  speechAttempts: number;
  touchAttempts: number;
  reviewedSpeechAttempts: number;
  agreementCount: number;
  agreementPct: number | null; // Pilot target >= 80%
  wrongAcceptedCount: number;
  wrongAcceptedPct: number | null; // Pilot target < 10%
  unpromptedWordCount: number;
  carryOverWordCount: number; // Pilot target >= 2 words per student
  carryOverTotalEvents: number;
  avgRecordMinutes: number | null;
  byWord: WordProgressRow[];
}

/**
 * Compute IEP goal record & pilot feasibility metrics from raw attempts and carry-over logs.
 */
export function computeGoalMetrics(
  words: IEPWord[],
  attempts: PracticeAttempt[],
  carryOverLogs: CarryOverLog[],
  sessions: PracticeSessionLog[],
): GoalMetricsSummary {
  const speechAttempts = attempts.filter((a) => a.inputMode === 'speech');
  const touchAttempts = attempts.filter((a) => a.inputMode === 'touch');

  // Agreement with teacher: among speech attempts where teacher provided judgement
  const reviewed = speechAttempts.filter(
    (a) => a.teacherDecision === 'understood' || a.teacherDecision === 'try-again',
  );
  let agreementCount = 0;
  let wrongAcceptedCount = 0;

  for (const a of reviewed) {
    const appAccepted = a.appDecision === 'matched';
    const teacherAccepted = a.teacherDecision === 'understood';
    if (appAccepted === teacherAccepted) agreementCount++;
    if (appAccepted && !teacherAccepted) wrongAcceptedCount++;
  }

  const unpromptedWords = new Set<string>();
  for (const a of attempts) {
    const succeeded =
      a.inputMode === 'touch' ||
      a.teacherDecision === 'understood' ||
      (a.appDecision === 'matched' && a.teacherDecision === 'none');
    if (succeeded && a.promptUsed === 'none') {
      unpromptedWords.add(a.wordId);
    }
  }

  const carryOverWords = new Set(carryOverLogs.map((l) => l.wordId));

  const recordMins = sessions
    .map((s) => s.recordTimeMinutes)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0);

  const byWord: WordProgressRow[] = words.map((w) => {
    const wAttempts = attempts.filter((a) => a.wordId === w.id);
    const wSpeech = wAttempts.filter((a) => a.inputMode === 'speech').length;
    const wTouch = wAttempts.filter((a) => a.inputMode === 'touch').length;
    const understood = wAttempts.filter(
      (a) =>
        a.inputMode === 'touch' ||
        a.teacherDecision === 'understood' ||
        (a.appDecision === 'matched' && a.teacherDecision === 'none'),
    ).length;
    const tryAgain = wAttempts.filter((a) => a.teacherDecision === 'try-again').length;
    const unprompted = wAttempts.filter((a) => a.promptUsed === 'none').length;
    const promptsNeeded = wAttempts.filter((a) => a.promptUsed !== 'none').length;
    const wCarry = carryOverLogs.filter((l) => l.wordId === w.id).length;
    const lastPracticed = wAttempts.length
      ? Math.max(...wAttempts.map((a) => a.timestamp))
      : undefined;

    return {
      wordId: w.id,
      word: w.word,
      homeWord: w.homeWord,
      goalLabel: w.goalLabel,
      totalAttempts: wAttempts.length,
      speechAttempts: wSpeech,
      touchAttempts: wTouch,
      understoodCount: understood,
      tryAgainCount: tryAgain,
      unpromptedCount: unprompted,
      promptsNeededCount: promptsNeeded,
      successRatePct: wAttempts.length ? Math.round((understood / wAttempts.length) * 100) : 0,
      carryOverCount: wCarry,
      lastPracticed,
    };
  });

  return {
    totalAttempts: attempts.length,
    speechAttempts: speechAttempts.length,
    touchAttempts: touchAttempts.length,
    reviewedSpeechAttempts: reviewed.length,
    agreementCount,
    agreementPct: reviewed.length ? Math.round((agreementCount / reviewed.length) * 100) : null,
    wrongAcceptedCount,
    wrongAcceptedPct: reviewed.length
      ? Math.round((wrongAcceptedCount / reviewed.length) * 100)
      : null,
    unpromptedWordCount: unpromptedWords.size,
    carryOverWordCount: carryOverWords.size,
    carryOverTotalEvents: carryOverLogs.length,
    avgRecordMinutes: recordMins.length
      ? Math.round((recordMins.reduce((a, b) => a + b, 0) / recordMins.length) * 10) / 10
      : null,
    byWord,
  };
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const s = value === undefined ? '' : String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Build a privacy-safe CSV export for IEP review (uses Student Code, no audio blobs).
 */
export function buildProgressCsv(
  settings: ChildVoiceSettings,
  metrics: GoalMetricsSummary,
): string {
  const header = [
    'StudentCode',
    'Word',
    'HomeWord',
    'IEPGoal',
    'TotalAttempts',
    'SpeechAttempts',
    'TouchAttempts',
    'Understood',
    'TryAgain',
    'Unprompted',
    'PromptsNeeded',
    'SuccessRatePct',
    'CarryOverOutsideApp',
    'LastPracticedISO',
  ];

  const rows = metrics.byWord.map((r) => [
    settings.studentCode,
    r.word,
    r.homeWord,
    r.goalLabel,
    r.totalAttempts,
    r.speechAttempts,
    r.touchAttempts,
    r.understoodCount,
    r.tryAgainCount,
    r.unpromptedCount,
    r.promptsNeededCount,
    r.successRatePct,
    r.carryOverCount,
    r.lastPracticed ? new Date(r.lastPracticed).toISOString() : '',
  ]);

  const meta = [
    [],
    ['Summary', 'Value', 'PilotTarget'],
    [
      'App-Teacher Agreement %',
      metrics.agreementPct ?? 'N/A',
      '>= 80%',
    ],
    [
      'Wrong Attempts Accepted %',
      metrics.wrongAcceptedPct ?? 'N/A',
      '< 10%',
    ],
    ['Unprompted Words Used', metrics.unpromptedWordCount, 'Improvement'],
    ['Carry-Over Words Used Outside App', metrics.carryOverWordCount, '>= 2 per student'],
    ['Avg Record Time (min)', metrics.avgRecordMinutes ?? 'N/A', 'Lower than before'],
  ];

  return [header, ...rows, ...meta]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
}

export function buildProgressJson(
  settings: ChildVoiceSettings,
  metrics: GoalMetricsSummary,
  carryOverLogs: CarryOverLog[],
  attempts: PracticeAttempt[],
): string {
  return JSON.stringify(
    {
      schemaVersion: '1.0',
      product: 'SwaraSetu',
      exportedAt: new Date().toISOString(),
      privacyNote: 'Exported using pseudonym student code. No raw child audio included.',
      studentCode: settings.studentCode,
      consentSigned: settings.consentSigned,
      matchThreshold: settings.matchThreshold,
      metrics,
      carryOverLogs,
      attemptsCount: attempts.length,
    },
    null,
    2,
  );
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
