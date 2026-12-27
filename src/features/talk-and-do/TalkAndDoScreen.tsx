import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Hand,
  RefreshCw,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import type {
  ChildVoiceSettings,
  ChildWithConfig,
  IEPWord,
  LookSnapshot,
  PracticeAttempt,
  PracticeSessionLog,
  PromptLevel,
  VoiceSample,
} from '../../db/schema';
import { makeId } from '../../db/repos/profiles';
import {
  savePracticeAttempt,
  saveSessionLog,
  saveVoiceSample,
} from '../../db/repos/swarasetu';
import type { TranslationDict } from '../../i18n/en';
import {
  decodeAudioBlobToFeatures,
  isMicRecordingSupported,
  playWordPrompt,
  startMicRecording,
  stopAllAudio,
  type ActiveRecordingSession,
} from '../../lib/audio';
import {
  localPrototypeVoiceMatcher,
  type MatchResult,
} from '../../lib/voiceMatcher';
import { speakText } from '../../lib/speech';
import { ActionScene } from '../../components/action-scenes/ActionScene';
import { MicButton } from '../../components/ui/MicButton';

interface TalkAndDoScreenProps {
  dict: TranslationDict;
  child: ChildWithConfig;
  look: LookSnapshot;
  words: IEPWord[];
  samples: VoiceSample[];
  voiceSettings: ChildVoiceSettings;
  activityTitle?: string;
  filterWordIds?: string[];
  onSamplesUpdated: (next: VoiceSample[]) => void;
  onAttemptSaved: (attempt: PracticeAttempt) => void;
  onExit: () => void;
  onGoToMyWords: () => void;
}

type Stage = 'assent' | 'practice' | 'summary';

interface PendingCheck {
  attempt: PracticeAttempt;
  blob: Blob;
  features: number[][];
  trimmedDurationMs: number;
  match: MatchResult;
}

function formatResponse(word: IEPWord, childName: string): string {
  const tpl = word.responseTemplate || '{home}! {name} wants {word}.';
  return tpl
    .replace(/\{home\}/g, word.homeWord || word.word)
    .replace(/\{name\}/g, childName)
    .replace(/\{word\}/g, word.word.toLowerCase());
}

export function TalkAndDoScreen({
  dict,
  child,
  look,
  words,
  samples,
  voiceSettings,
  activityTitle,
  filterWordIds,
  onSamplesUpdated,
  onAttemptSaved,
  onExit,
  onGoToMyWords,
}: TalkAndDoScreenProps) {
  const t = dict.talkAndDo;
  const lang = child.passport.needs.language;

  const deck = words.filter((w) => {
    if (!w.active) return false;
    if (filterWordIds && filterWordIds.length > 0) {
      return filterWordIds.includes(w.id);
    }
    return true;
  });

  const [stage, setStage] = useState<Stage>('assent');
  const [sessionId] = useState(() => makeId('sess'));
  const [sessionStartedAt, setSessionStartedAt] = useState<number>(Date.now());
  const [attemptCount, setAttemptCount] = useState(0);
  const [stoppedByChild, setStoppedByChild] = useState(false);

  const [index, setIndex] = useState(0);
  const [tryNumber, setTryNumber] = useState<1 | 2>(1);
  const [promptUsed, setPromptUsed] = useState<PromptLevel>('none');
  const [activated, setActivated] = useState(false);
  const [responseText, setResponseText] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [recording, setRecording] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [pendingCheck, setPendingCheck] = useState<PendingCheck | null>(null);
  const [saveSampleChecked, setSaveSampleChecked] = useState(true);
  const [recordMinutes, setRecordMinutes] = useState('2');
  const [micError, setMicError] = useState<string | null>(null);
  const [justMatched, setJustMatched] = useState<PracticeAttempt | null>(null);

  const recorderRef = useRef<ActiveRecordingSession | null>(null);
  const currentWord: IEPWord | undefined = deck[index];

  // Clean up mic / audio on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      stopAllAudio();
    };
  }, []);

  const resetWordState = useCallback(() => {
    setActivated(false);
    setResponseText(null);
    setStatusNote(null);
    setPendingCheck(null);
    setJustMatched(null);
    setPromptUsed('none');
    setTryNumber(1);
    setMicError(null);
  }, []);

  const playPromptForCurrent = useCallback(
    (word: IEPWord) => {
      playWordPrompt(word, {
        lang,
        rate: look.speechRate,
        soundOn: look.soundOn,
      });
    },
    [lang, look.speechRate, look.soundOn],
  );

  const celebrateWord = useCallback(
    (word: IEPWord) => {
      const msg = formatResponse(word, child.profile.nickname);
      setActivated(true);
      setResponseText(msg);
      speakText(msg, {
        lang,
        rate: look.speechRate,
        soundOn: look.soundOn,
      });
    },
    [child.profile.nickname, lang, look.speechRate, look.soundOn],
  );

  const advanceToNextWord = useCallback(() => {
    resetWordState();
    if (index + 1 >= deck.length) {
      setStage('summary');
    } else {
      setIndex((i) => i + 1);
    }
  }, [deck.length, index, resetWordState]);

  const handleStartWithAssent = () => {
    const now = Date.now();
    setSessionStartedAt(now);
    setStage('practice');
    if (currentWord) {
      window.setTimeout(() => playPromptForCurrent(currentWord), 250);
    }
  };

  const handleChildStop = async () => {
    recorderRef.current?.cancel();
    setRecording(false);
    stopAllAudio();
    setStoppedByChild(true);
    const log: PracticeSessionLog = {
      id: sessionId,
      childId: child.profile.id,
      activityTitle: activityTitle || t.title,
      startedAt: sessionStartedAt,
      endedAt: Date.now(),
      assentGiven: stage !== 'assent',
      stoppedByChild: true,
      attemptCount,
    };
    await saveSessionLog(log);
    onExit();
  };

  const handleSaveAndFinish = async () => {
    const mins = parseFloat(recordMinutes);
    const log: PracticeSessionLog = {
      id: sessionId,
      childId: child.profile.id,
      activityTitle: activityTitle || t.title,
      startedAt: sessionStartedAt,
      endedAt: Date.now(),
      recordTimeMinutes: Number.isFinite(mins) && mins >= 0 ? mins : undefined,
      assentGiven: true,
      stoppedByChild,
      attemptCount,
    };
    await saveSessionLog(log);
    onExit();
  };

  // Equal alternative: Touch to ask
  const handleTouchAlternative = async () => {
    if (!currentWord || recording || busy) return;
    setMicError(null);
    setPendingCheck(null);
    setJustMatched(null);

    const attempt: PracticeAttempt = {
      id: makeId('att'),
      childId: child.profile.id,
      wordId: currentWord.id,
      sessionId,
      inputMode: 'touch',
      appPredictionWordId: currentWord.id,
      appConfidence: 1,
      appDecision: 'touch',
      teacherDecision: 'understood',
      promptUsed,
      tryNumber,
      savedAsSample: false,
      timestamp: Date.now(),
    };
    await savePracticeAttempt(attempt);
    onAttemptSaved(attempt);
    setAttemptCount((c) => c + 1);
    celebrateWord(currentWord);
    setStatusNote(t.matchedBadge);
  };

  // Speech attempt: Push-to-talk start/stop
  const handleToggleMic = async () => {
    if (!currentWord) return;
    setMicError(null);

    if (!recording) {
      if (!isMicRecordingSupported()) {
        setMicError(t.micUnavailable);
        return;
      }
      try {
        stopAllAudio();
        setPendingCheck(null);
        setJustMatched(null);
        setActivated(false);
        setResponseText(null);
        setStatusNote(null);
        const session = await startMicRecording(setMicLevel);
        recorderRef.current = session;
        setRecording(true);
      } catch {
        setMicError(t.micDenied);
      }
      return;
    }

    // Stop & run prototype matching
    const session = recorderRef.current;
    recorderRef.current = null;
    setRecording(false);
    setBusy(true);
    setStatusNote(t.matchingBusy);

    try {
      const blob = await session!.stop();
      const decoded = await decodeAudioBlobToFeatures(blob);
      const wordSamples = samples.filter((s) =>
        deck.some((w) => w.id === s.wordId),
      );
      const match = localPrototypeVoiceMatcher.match(
        decoded.features,
        wordSamples.length ? wordSamples : samples,
        words,
        {
          matchThreshold: voiceSettings.matchThreshold,
          marginThreshold: voiceSettings.marginThreshold,
          expectedWordId: currentWord.id,
        },
      );

      const attempt: PracticeAttempt = {
        id: makeId('att'),
        childId: child.profile.id,
        wordId: currentWord.id,
        sessionId,
        inputMode: 'speech',
        appPredictionWordId: match.predictedWordId,
        appConfidence: match.confidence,
        appDecision: match.decision,
        teacherDecision: match.decision === 'matched' ? 'none' : 'none',
        promptUsed,
        tryNumber,
        savedAsSample: false,
        timestamp: Date.now(),
      };

      if (match.decision === 'matched') {
        await savePracticeAttempt(attempt);
        onAttemptSaved(attempt);
        setAttemptCount((c) => c + 1);
        celebrateWord(currentWord);
        setJustMatched(attempt);
        setStatusNote(
          `${t.matchedBadge} (${Math.round(match.confidence * 100)}%)`,
        );
      } else {
        // Unsure or no samples yet -> ask the teacher for ONE tap!
        setSaveSampleChecked(decoded.features.length > 0);
        setPendingCheck({
          attempt,
          blob,
          features: decoded.features,
          trimmedDurationMs: decoded.trimmedDurationMs,
          match,
        });
        setStatusNote(
          match.decision === 'no-match' ? t.noSamplesBadge : t.unsureBadge,
        );
      }
    } catch {
      setMicError(t.micUnavailable);
      setStatusNote(null);
    } finally {
      setBusy(false);
    }
  };

  // Teacher settles an uncertain attempt with ONE tap: Understood
  const handleTeacherUnderstood = async () => {
    if (!currentWord || !pendingCheck) return;
    let savedSampleId: string | undefined;
    let savedAsSample = false;

    // App keeps the sample ONLY if marked understood!
    if (saveSampleChecked && pendingCheck.features.length > 0) {
      const sample: VoiceSample = {
        id: makeId('smp'),
        childId: child.profile.id,
        wordId: currentWord.id,
        audioBlob: pendingCheck.blob,
        trimmedDurationMs: pendingCheck.trimmedDurationMs,
        features: pendingCheck.features,
        dayLabel: new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        }),
        source: 'teacher-confirmed',
        createdAt: Date.now(),
      };
      await saveVoiceSample(sample);
      onSamplesUpdated([...samples, sample]);
      savedSampleId = sample.id;
      savedAsSample = true;
    }

    const finalAttempt: PracticeAttempt = {
      ...pendingCheck.attempt,
      teacherDecision: 'understood',
      savedAsSample,
      sampleId: savedSampleId,
    };
    await savePracticeAttempt(finalAttempt);
    onAttemptSaved(finalAttempt);
    setAttemptCount((c) => c + 1);
    setPendingCheck(null);
    celebrateWord(currentWord);
    setStatusNote(t.understood);
  };

  // Teacher settles an uncertain attempt: Try again (after 2 tries, gently move on!)
  const handleTeacherTryAgain = async () => {
    if (!currentWord || !pendingCheck) return;
    const finalAttempt: PracticeAttempt = {
      ...pendingCheck.attempt,
      teacherDecision: 'try-again',
    };
    await savePracticeAttempt(finalAttempt);
    onAttemptSaved(finalAttempt);
    setAttemptCount((c) => c + 1);
    setPendingCheck(null);

    if (tryNumber >= 2) {
      // Never get stuck on failure: move on gently after two tries
      setStatusNote(t.movedOnNote);
      window.setTimeout(() => {
        advanceToNextWord();
      }, 950);
    } else {
      setTryNumber(2);
      setActivated(false);
      setResponseText(null);
      setStatusNote(t.tryAgainHint);
      playPromptForCurrent(currentWord);
    }
  };

  // Teacher can also mark a matched attempt as actually wrong (for honest pilot metrics!)
  const handleMarkAutoMatchWrong = async () => {
    if (!justMatched || !currentWord) return;
    const corrected: PracticeAttempt = {
      ...justMatched,
      teacherDecision: 'try-again',
    };
    await savePracticeAttempt(corrected);
    onAttemptSaved(corrected);
    setJustMatched(null);
    setActivated(false);
    setResponseText(null);
    if (tryNumber >= 2) {
      setStatusNote(t.movedOnNote);
      window.setTimeout(() => advanceToNextWord(), 900);
    } else {
      setTryNumber(2);
      setStatusNote(t.tryAgainHint);
      playPromptForCurrent(currentWord);
    }
  };

  const handleMarkAutoMatchConfirmed = async () => {
    if (!justMatched) return;
    const confirmed: PracticeAttempt = {
      ...justMatched,
      teacherDecision: 'understood',
    };
    await savePracticeAttempt(confirmed);
    onAttemptSaved(confirmed);
    setJustMatched(null);
  };

  if (deck.length === 0) {
    return (
      <div className="page-container stack-md">
        <button type="button" className="btn btn-compact" onClick={onExit} style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{dict.nav.back}</span>
        </button>
        <div className="card stack-sm" style={{ textAlign: 'center', padding: 36 }}>
          <h1 className="page-title">{dict.myWords.emptyTitle}</h1>
          <p className="muted">{dict.myWords.emptyBody}</p>
          <div style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-primary" onClick={onGoToMyWords}>
              {dict.home.myWords}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Child picture-based assent before starting
  if (stage === 'assent') {
    return (
      <div className="page-container stack-md" style={{ maxWidth: 680 }}>
        <button type="button" className="btn btn-compact" onClick={onExit} style={{ alignSelf: 'flex-start' }}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{dict.nav.back}</span>
        </button>

        <div className="card talk-stage" style={{ padding: '36px 24px' }}>
          <ActionScene actionType="help" activated={false} label={t.assentTitle} size={150} />
          <h1 className="page-title" style={{ margin: 0 }}>{t.assentTitle}</h1>
          <p className="page-subtitle">{t.assentSubtitle}</p>
          <div className="row-wrap" style={{ justifyContent: 'center', gap: 16, marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-primary mic-btn-large"
              onClick={handleStartWithAssent}
              data-scan-item="true"
            >
              <Check size={24} aria-hidden="true" />
              <span>{t.assentYes}</span>
            </button>
            <button
              type="button"
              className="btn btn-calm mic-btn-large"
              onClick={handleChildStop}
              data-scan-item="true"
            >
              <Square size={20} aria-hidden="true" />
              <span>{t.assentStop}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Session Summary
  if (stage === 'summary') {
    return (
      <div className="page-container stack-md" style={{ maxWidth: 680 }}>
        <div className="card talk-stage" style={{ padding: '36px 24px' }}>
          <ActionScene actionType="custom" activated={true} label={t.sessionDoneTitle} size={140} />
          <h1 className="page-title" style={{ margin: 0 }}>{t.sessionDoneTitle}</h1>
          <p className="page-subtitle">{t.sessionDoneSub}</p>
          <div className="chip chip-calm">
            {attemptCount} {dict.goalRecord.colAttempts.toLowerCase()}
          </div>

          <div className="card-subtle stack-sm" style={{ width: '100%', maxWidth: 420, textAlign: 'left' }}>
            <label htmlFor="session-record-mins" style={{ fontWeight: 600 }}>
              {t.recordMinutesLabel}
            </label>
            <input
              id="session-record-mins"
              type="number"
              min={0}
              max={60}
              step={0.5}
              className="text-input"
              value={recordMinutes}
              onChange={(e) => setRecordMinutes(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn btn-primary mic-btn-large"
            onClick={handleSaveAndFinish}
            data-scan-item="true"
          >
            <Check size={22} aria-hidden="true" />
            <span>{t.saveAndExit}</span>
          </button>
        </div>
      </div>
    );
  }

  // Active Talk & Do practice stage
  const word = currentWord!;
  const wordSampleCount = samples.filter((s) => s.wordId === word.id).length;

  return (
    <div className="page-container stack-md" style={{ maxWidth: 820 }}>
      <div className="row-between">
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-compact"
            onClick={handleChildStop}
            data-scan-item="true"
          >
            <Square size={16} aria-hidden="true" />
            <span>{t.stopSession}</span>
          </button>
          <span className="chip chip-primary">
            {t.wordProgress} {index + 1} / {deck.length}
          </span>
          <span className="chip">
            {t.tryCount} {tryNumber} {t.ofTwo}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-compact"
          onClick={() => advanceToNextWord()}
          data-scan-item="true"
        >
          <span>{index + 1 >= deck.length ? t.finishSession : t.skipNext}</span>
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Main child-facing card */}
      <div className="card talk-stage" style={{ padding: '28px 20px' }}>
        <ActionScene
          actionType={word.actionType}
          activated={activated}
          photoBlob={word.photoBlob}
          label={word.homeWord || word.word}
          size={210}
        />

        {look.captions && (
          <div className="caption-box" aria-live="polite">
            <div style={{ fontSize: '1.3em' }}>{word.homeWord || word.word}</div>
            {word.homeWord && word.homeWord !== word.word && (
              <div className="muted" style={{ fontSize: '0.78em', fontWeight: 500 }}>
                {word.transliteration ? `${word.transliteration} · ` : ''}
                {word.word}
              </div>
            )}
          </div>
        )}

        {responseText && (
          <div className="gentle-banner" role="status" aria-live="polite" style={{ fontSize: '1.15em' }}>
            <Check size={22} aria-hidden="true" />
            <span>{responseText}</span>
          </div>
        )}

        {statusNote && !responseText && (
          <div className="chip chip-accent" role="status" aria-live="polite">
            {statusNote}
          </div>
        )}

        {micError && (
          <div className="warning-banner" role="alert">
            {micError}
          </div>
        )}

        {/* Child action controls: Listen, Push-to-Talk, and Equal-Alternative Touch */}
        <div className="row-wrap" style={{ justifyContent: 'center', gap: 14 }}>
          <button
            type="button"
            className="btn"
            onClick={() => playPromptForCurrent(word)}
            disabled={recording}
            data-scan-item="true"
          >
            <Volume2 size={20} aria-hidden="true" />
            <span>{t.hearWord}</span>
          </button>

          <MicButton
            recording={recording}
            disabled={busy || Boolean(pendingCheck)}
            level={micLevel}
            startLabel={t.speakPrompt}
            stopLabel={t.stopRecording}
            onToggle={handleToggleMic}
          />

          <button
            type="button"
            className="btn btn-calm"
            onClick={handleTouchAlternative}
            disabled={recording || busy}
            data-scan-item="true"
          >
            <Hand size={20} aria-hidden="true" />
            <span>{t.touchAlternative}</span>
          </button>
        </div>

        {/* One-tap teacher confirmation for auto-matched attempts (optional override for pilot accuracy) */}
        {justMatched && (
          <div className="card-subtle row-wrap" style={{ justifyContent: 'center', gap: 10 }}>
            <span className="muted" style={{ fontSize: '0.88em', fontWeight: 600 }}>
              {t.teacherCheckTitle}:
            </span>
            <button
              type="button"
              className="btn btn-compact btn-calm"
              onClick={handleMarkAutoMatchConfirmed}
              data-scan-item="true"
            >
              <Check size={16} aria-hidden="true" />
              <span>{t.understood}</span>
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={handleMarkAutoMatchWrong}
              data-scan-item="true"
            >
              <XCircle size={16} aria-hidden="true" />
              <span>{t.tryAgain}</span>
            </button>
          </div>
        )}

        {/* Next word button after celebration */}
        {activated && !pendingCheck && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => advanceToNextWord()}
            data-scan-item="true"
          >
            <span>{index + 1 >= deck.length ? t.finishSession : t.skipNext}</span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* One-Tap Teacher Check Panel when app is unsure */}
      {pendingCheck && (
        <div className="teacher-check-box stack-sm" role="region" aria-label={t.teacherCheckTitle}>
          <div className="row-between">
            <strong>{t.teacherCheckTitle}</strong>
            <span className="chip">
              {Math.round(pendingCheck.match.confidence * 100)}% · {pendingCheck.match.decision}
            </span>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: '0.92em' }}>
            {pendingCheck.match.reason}
          </p>

          {pendingCheck.features.length > 0 && (
            <label className="row-wrap" style={{ cursor: 'pointer', fontSize: '0.92em', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={saveSampleChecked}
                onChange={(e) => setSaveSampleChecked(e.target.checked)}
                style={{ width: 20, height: 20 }}
              />
              <span>{t.saveSampleLabel}</span>
            </label>
          )}

          <div className="row-wrap" style={{ gap: 12 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleTeacherUnderstood}
              data-scan-item="true"
            >
              <Check size={20} aria-hidden="true" />
              <span>{t.understood}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={handleTeacherTryAgain}
              data-scan-item="true"
            >
              <RefreshCw size={18} aria-hidden="true" />
              <span>{t.tryAgain}</span>
            </button>
          </div>
        </div>
      )}

      {/* Teacher quick prompt-level tag */}
      <div className="card-subtle row-between focus-hide">
        <span style={{ fontWeight: 600, fontSize: '0.9em' }}>{t.promptUsed}:</span>
        <div className="row-wrap">
          {(['none', 'visual', 'audio', 'teacher'] as PromptLevel[]).map((level) => (
            <button
              key={level}
              type="button"
              className={`btn btn-compact ${promptUsed === level ? 'btn-primary' : ''}`}
              aria-pressed={promptUsed === level}
              onClick={() => setPromptUsed(level)}
            >
              {level === 'none'
                ? t.promptNone
                : level === 'visual'
                  ? t.promptVisual
                  : level === 'audio'
                    ? t.promptAudio
                    : t.promptTeacher}
            </button>
          ))}
        </div>
        <span className="muted" style={{ fontSize: '0.84em' }}>
          {wordSampleCount} {dict.home.samplesCount}
        </span>
      </div>
    </div>
  );
}
