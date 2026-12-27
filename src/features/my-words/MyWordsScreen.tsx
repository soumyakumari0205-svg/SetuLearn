import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Play,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  ActionSceneType,
  ChildWithConfig,
  IEPWord,
  LookSnapshot,
  VoiceSample,
} from '../../db/schema';
import { makeId } from '../../db/repos/profiles';
import {
  deleteIEPWord,
  deleteVoiceSample,
  saveIEPWord,
  saveVoiceSample,
  seedStarterWordsForChild,
} from '../../db/repos/swarasetu';
import type { TranslationDict } from '../../i18n/en';
import {
  decodeAudioBlobToFeatures,
  isMicRecordingSupported,
  playAudioBlob,
  playWordPrompt,
  startMicRecording,
  stopAllAudio,
  type ActiveRecordingSession,
} from '../../lib/audio';
import { findSimilarWordPairs } from '../../lib/voiceMatcher';
import { ActionScene } from '../../components/action-scenes/ActionScene';
import { MicButton } from '../../components/ui/MicButton';

interface MyWordsScreenProps {
  dict: TranslationDict;
  child: ChildWithConfig;
  look: LookSnapshot;
  words: IEPWord[];
  samples: VoiceSample[];
  onWordsChange: (next: IEPWord[]) => void;
  onSamplesChange: (next: VoiceSample[]) => void;
  onBack: () => void;
}

type ActiveRecorderKey = { type: 'teacher' | 'child'; wordId: string } | null;

const ACTION_TYPES: ActionSceneType[] = [
  'water',
  'food',
  'bus',
  'help',
  'toilet',
  'more',
  'stop',
  'custom',
];

export function MyWordsScreen({
  dict,
  child,
  look,
  words,
  samples,
  onWordsChange,
  onSamplesChange,
  onBack,
}: MyWordsScreenProps) {
  const t = dict.myWords;
  const lang = child.passport.needs.language;

  const [showAddForm, setShowAddForm] = useState(false);
  const [newEn, setNewEn] = useState('');
  const [newHome, setNewHome] = useState('');
  const [newGoal, setNewGoal] = useState('Ask for basic needs');
  const [newAction, setNewAction] = useState<ActionSceneType>('custom');
  const [dayLabel, setDayLabel] = useState('Day 1');

  const [activeRec, setActiveRec] = useState<ActiveRecorderKey>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recorderRef = useRef<ActiveRecordingSession | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      stopAllAudio();
    };
  }, []);

  const similarWarnings = useMemo(
    () => findSimilarWordPairs(samples, words, 0.72),
    [samples, words],
  );

  const handleSeed = async (includeOptional: boolean) => {
    const next = await seedStarterWordsForChild(
      child.profile.id,
      lang,
      includeOptional,
    );
    onWordsChange(next);
  };

  const handleAddCustomWord = async (e: React.FormEvent) => {
    e.preventDefault();
    const enVal = newEn.trim();
    if (!enVal) return;
    const homeVal = newHome.trim() || enVal;
    const now = Date.now();
    const word: IEPWord = {
      id: makeId('word'),
      childId: child.profile.id,
      word: enVal,
      homeWord: homeVal,
      transliteration: homeVal.toLowerCase(),
      translations: {
        en: enVal,
        hi: lang === 'hi' ? homeVal : enVal,
        kn: lang === 'kn' ? homeVal : enVal,
      },
      responseTemplate: `${homeVal}! ${child.profile.nickname} said ${homeVal}.`,
      actionType: newAction,
      category: 'objects',
      goalLabel: newGoal.trim() || 'Functional communication',
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    const saved = await saveIEPWord(word);
    onWordsChange([...words, saved]);
    setNewEn('');
    setNewHome('');
    setShowAddForm(false);
  };

  const handlePhotoUpload = async (word: IEPWord, file: File | undefined) => {
    if (!file) return;
    const saved = await saveIEPWord({ ...word, photoBlob: file });
    onWordsChange(words.map((w) => (w.id === saved.id ? saved : w)));
  };

  const handleToggleActive = async (word: IEPWord) => {
    const saved = await saveIEPWord({ ...word, active: !word.active });
    onWordsChange(words.map((w) => (w.id === saved.id ? saved : w)));
  };

  const handleDeleteWord = async (wordId: string) => {
    if (!window.confirm(t.deleteWordConfirm)) return;
    await deleteIEPWord(wordId);
    onWordsChange(words.filter((w) => w.id !== wordId));
    onSamplesChange(samples.filter((s) => s.wordId !== wordId));
  };

  const handleToggleRecording = async (
    word: IEPWord,
    type: 'teacher' | 'child',
  ) => {
    setErrorMsg(null);
    const isSameActive = activeRec?.type === type && activeRec.wordId === word.id;

    if (!isSameActive) {
      if (activeRec) {
        recorderRef.current?.cancel();
        recorderRef.current = null;
        setActiveRec(null);
      }
      if (!isMicRecordingSupported()) {
        setErrorMsg(dict.talkAndDo.micUnavailable);
        return;
      }
      try {
        stopAllAudio();
        const session = await startMicRecording(setMicLevel);
        recorderRef.current = session;
        setActiveRec({ type, wordId: word.id });
      } catch {
        setErrorMsg(dict.talkAndDo.micDenied);
      }
      return;
    }

    const session = recorderRef.current;
    recorderRef.current = null;
    setActiveRec(null);

    try {
      const blob = await session!.stop();
      if (type === 'teacher') {
        const saved = await saveIEPWord({ ...word, teacherVoiceBlob: blob });
        onWordsChange(words.map((w) => (w.id === saved.id ? saved : w)));
      } else {
        const decoded = await decodeAudioBlobToFeatures(blob);
        const sample: VoiceSample = {
          id: makeId('smp'),
          childId: child.profile.id,
          wordId: word.id,
          audioBlob: blob,
          trimmedDurationMs: decoded.trimmedDurationMs,
          features: decoded.features,
          dayLabel,
          source: 'training',
          createdAt: Date.now(),
        };
        await saveVoiceSample(sample);
        onSamplesChange([...samples, sample]);
      }
    } catch {
      setErrorMsg('Could not save recording. Please try again.');
    }
  };

  const handleDeleteSample = async (sampleId: string) => {
    await deleteVoiceSample(sampleId);
    onSamplesChange(samples.filter((s) => s.id !== sampleId));
  };

  return (
    <div className="page-container stack-md">
      <div className="row-between">
        <button type="button" className="btn btn-compact" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{dict.nav.back}</span>
        </button>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-compact"
            onClick={() => handleSeed(false)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>{t.addStarter}</span>
          </button>
          <button
            type="button"
            className="btn btn-compact"
            onClick={() => handleSeed(true)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>{t.addMoreStarters}</span>
          </button>
          <button
            type="button"
            className="btn btn-compact btn-primary"
            onClick={() => setShowAddForm((v) => !v)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>{t.addCustom}</span>
          </button>
        </div>
      </div>

      <div>
        <h1 className="page-title">{t.title}</h1>
        <p className="page-subtitle">{t.subtitle}</p>
      </div>

      {/* Day selector for multi-day sampling */}
      <div className="card-subtle row-between">
        <span style={{ fontWeight: 600 }}>{t.recommended}</span>
        <div className="row-wrap">
          <span className="muted" style={{ fontSize: '0.88em' }}>{t.dayTag}:</span>
          {['Day 1', 'Day 2', 'Day 3'].map((d) => (
            <button
              key={d}
              type="button"
              className={`btn btn-compact ${dayLabel === d ? 'btn-primary' : ''}`}
              onClick={() => setDayLabel(d)}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="warning-banner" role="alert">
          {errorMsg}
        </div>
      )}

      {/* Similar-sounding word collision warning */}
      {similarWarnings.length > 0 && (
        <div className="warning-banner stack-sm" role="alert">
          <strong className="row-wrap">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{t.similarWarningTitle}</span>
          </strong>
          <p style={{ margin: 0, fontSize: '0.9em' }}>{t.similarWarningBody}</p>
          <div className="row-wrap">
            {similarWarnings.map((w, idx) => (
              <span key={idx} className="chip">
                {w.wordALabel} ↔ {w.wordBLabel} ({Math.round(w.similarity * 100)}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Add Custom Word Form */}
      {showAddForm && (
        <form className="card stack-sm" onSubmit={handleAddCustomWord}>
          <h2 className="section-title" style={{ margin: 0 }}>{t.addCustom}</h2>
          <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <label htmlFor="word-en" style={{ fontWeight: 600, fontSize: '0.9em' }}>
                {t.customWordEn}
              </label>
              <input
                id="word-en"
                className="text-input"
                value={newEn}
                onChange={(e) => setNewEn(e.target.value)}
                placeholder="e.g. Water"
                required
              />
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <label htmlFor="word-home" style={{ fontWeight: 600, fontSize: '0.9em' }}>
                {t.customWordHome}
              </label>
              <input
                id="word-home"
                className="text-input"
                value={newHome}
                onChange={(e) => setNewHome(e.target.value)}
                placeholder="e.g. Neeru / पानी"
              />
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <label htmlFor="word-goal" style={{ fontWeight: 600, fontSize: '0.9em' }}>
                {t.customGoal}
              </label>
              <input
                id="word-goal"
                className="text-input"
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
              />
            </div>
            <div style={{ minWidth: 150 }}>
              <label htmlFor="word-action" style={{ fontWeight: 600, fontSize: '0.9em' }}>
                {t.customAction}
              </label>
              <select
                id="word-action"
                className="text-input"
                value={newAction}
                onChange={(e) => setNewAction(e.target.value as ActionSceneType)}
              >
                {ACTION_TYPES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="row-wrap">
            <button type="submit" className="btn btn-primary btn-compact">
              {t.saveWord}
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => setShowAddForm(false)}
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}

      {words.length === 0 ? (
        <div className="card stack-sm" style={{ textAlign: 'center', padding: 40 }}>
          <h2 style={{ margin: 0 }}>{t.emptyTitle}</h2>
          <p className="muted" style={{ margin: '4px auto 12px', maxWidth: 480 }}>
            {t.emptyBody}
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleSeed(false)}
            >
              <Plus size={18} aria-hidden="true" />
              <span>{t.addStarter}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="word-grid">
          {words.map((word) => {
            const wordSamples = samples.filter((s) => s.wordId === word.id);
            const recTeacher =
              activeRec?.type === 'teacher' && activeRec.wordId === word.id;
            const recChild =
              activeRec?.type === 'child' && activeRec.wordId === word.id;

            return (
              <div key={word.id} className="card stack-sm">
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div className="row-wrap" style={{ gap: 12 }}>
                    <ActionScene
                      actionType={word.actionType}
                      activated={false}
                      photoBlob={word.photoBlob}
                      label={word.word}
                      size={74}
                    />
                    <div>
                      <div style={{ fontSize: '1.2em', fontWeight: 700 }}>
                        {word.homeWord || word.word}
                      </div>
                      <div className="muted" style={{ fontSize: '0.85em' }}>
                        {word.word} · {word.goalLabel}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-compact"
                    aria-label={`${t.deleteWord} ${word.word}`}
                    onClick={() => handleDeleteWord(word.id)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                {/* Active toggle */}
                <button
                  type="button"
                  className="toggle-row"
                  aria-pressed={word.active}
                  onClick={() => handleToggleActive(word)}
                  style={{ minHeight: 44 }}
                >
                  <span style={{ fontSize: '0.88em' }}>{t.activeToggle}</span>
                  <span className="toggle-pill" aria-hidden="true" />
                </button>

                {/* Photo Upload */}
                <div className="row-between">
                  <span style={{ fontSize: '0.88em', fontWeight: 600 }}>
                    {t.photoLabel}
                  </span>
                  <label className="btn btn-compact" style={{ cursor: 'pointer' }}>
                    <Camera size={16} aria-hidden="true" />
                    <span>{t.uploadPhoto}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => handlePhotoUpload(word, e.target.files?.[0])}
                    />
                  </label>
                </div>

                {/* Familiar Teacher Voice */}
                <div className="card-subtle stack-sm">
                  <div className="row-between">
                    <span style={{ fontSize: '0.88em', fontWeight: 600 }}>
                      {t.teacherVoice}
                    </span>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() =>
                        playWordPrompt(word, {
                          lang,
                          rate: look.speechRate,
                          soundOn: true,
                        })
                      }
                    >
                      <Volume2 size={15} aria-hidden="true" />
                      <span>{t.playVoice}</span>
                    </button>
                  </div>
                  <MicButton
                    size="compact"
                    recording={recTeacher}
                    level={recTeacher ? micLevel : 0}
                    startLabel={t.recordTeacher}
                    stopLabel={t.stopTeacher}
                    onToggle={() => handleToggleRecording(word, 'teacher')}
                  />
                </div>

                {/* Child voice samples (target: 5 samples across days) */}
                <div className="stack-sm">
                  <div className="row-between">
                    <span style={{ fontSize: '0.88em', fontWeight: 700 }}>
                      {t.childSamples}
                    </span>
                    <span
                      className={`chip ${wordSamples.length >= 5 ? 'chip-calm' : 'chip-accent'}`}
                    >
                      {wordSamples.length} / 5
                    </span>
                  </div>

                  <MicButton
                    size="compact"
                    recording={recChild}
                    level={recChild ? micLevel : 0}
                    startLabel={`${t.recordSample} (${dayLabel})`}
                    stopLabel={t.stopSample}
                    onToggle={() => handleToggleRecording(word, 'child')}
                  />

                  {wordSamples.map((s, idx) => (
                    <div key={s.id} className="sample-row">
                      <span style={{ fontSize: '0.82em', fontWeight: 600 }}>
                        #{idx + 1} · {s.dayLabel} · {(s.trimmedDurationMs / 1000).toFixed(1)}s
                        {s.source === 'teacher-confirmed' ? ' ✓' : ''}
                      </span>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-compact"
                          style={{ minHeight: 36, padding: '4px 10px' }}
                          onClick={() => playAudioBlob(s.audioBlob)}
                          aria-label={`Play sample ${idx + 1}`}
                        >
                          <Play size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-compact"
                          style={{ minHeight: 36, padding: '4px 10px' }}
                          onClick={() => handleDeleteSample(s.id)}
                          aria-label={`Delete sample ${idx + 1}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
