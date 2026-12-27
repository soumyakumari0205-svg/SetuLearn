import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ClipboardCheck,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ChildVoiceSettings,
  ChildWithConfig,
  IEPWord,
  LessonDraft,
  SchoolSurveyRecord,
  SupportedLanguage,
  VoiceSample,
} from '../../db/schema';
import {
  deleteAllRecordingsForChild,
  deleteLessonDraft,
  getSchoolSurvey,
  saveLessonDraft,
  saveSchoolSurvey,
  saveVoiceSettings,
} from '../../db/repos/swarasetu';
import type { TranslationDict } from '../../i18n/en';
import { draftLessonFromGoal } from '../../lib/lessonHelper';
import { evaluateThreshold, findSimilarWordPairs } from '../../lib/voiceMatcher';

interface TeacherHubScreenProps {
  dict: TranslationDict;
  child: ChildWithConfig;
  words: IEPWord[];
  samples: VoiceSample[];
  voiceSettings: ChildVoiceSettings;
  lessonDrafts: LessonDraft[];
  onVoiceSettingsChange: (next: ChildVoiceSettings) => void;
  onLessonDraftsChange: (next: LessonDraft[]) => void;
  onRecordingsDeleted: () => void;
  onLaunchLesson: (draft: LessonDraft) => void;
  onBack: () => void;
}

type TabKey = 'voice' | 'lesson' | 'privacy' | 'survey';

const OUT_OF_SCOPE_ITEMS = [
  'No diagnosis, disability scoring, or claims to replace a speech therapist.',
  'No open-ended AI chatbot for children.',
  'No emotion detection or camera monitoring.',
  'No leaderboards or comparisons between students.',
  'No separate heavy modules for every disability.',
];

const SURVEY_RECOMMENDATIONS: Record<SchoolSurveyRecord['primaryProfile'], string> = {
  'unclear-speech': 'Build SwaraSetu as described: child-adaptive word matching.',
  'non-speaking': 'Build teacher-made picture activities that work alongside Avaz or Jellow.',
  deaf: 'Focus on an Indian Sign Language and picture vocabulary tool designed with deaf teachers.',
  blind: 'Build a voice tutor that describes textbook diagrams in local languages.',
  dyslexic: 'Build Kannada reading practice after comparing with Google Read Along.',
};

export function TeacherHubScreen({
  dict,
  child,
  words,
  samples,
  voiceSettings,
  lessonDrafts,
  onVoiceSettingsChange,
  onLessonDraftsChange,
  onRecordingsDeleted,
  onLaunchLesson,
  onBack,
}: TeacherHubScreenProps) {
  const t = dict.teacherHub;
  const lang = child.passport.needs.language;

  const [tab, setTab] = useState<TabKey>('voice');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Voice Test state
  const [threshold, setThreshold] = useState(voiceSettings.matchThreshold);
  const [marginThreshold, setMarginThreshold] = useState(voiceSettings.marginThreshold);

  // Lesson Helper state
  const [goalInput, setGoalInput] = useState('');

  // Privacy & Consent state
  const [studentCode, setStudentCode] = useState(voiceSettings.studentCode);
  const [consentSigned, setConsentSigned] = useState(voiceSettings.consentSigned);
  const [consentDate, setConsentDate] = useState(voiceSettings.consentDate ?? '');
  const [consentGuardian, setConsentGuardian] = useState(voiceSettings.consentGuardian ?? '');
  const [researchAudioAllowed, setResearchAudioAllowed] = useState(
    voiceSettings.researchAudioAllowed,
  );

  // School Survey state
  const [survey, setSurvey] = useState<SchoolSurveyRecord | null>(null);

  useEffect(() => {
    getSchoolSurvey().then(setSurvey).catch(() => undefined);
  }, []);

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => {
      setSavedNotice((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const evalResult = useMemo(
    () => evaluateThreshold(samples, words, threshold, marginThreshold),
    [samples, words, threshold, marginThreshold],
  );

  const similarWarnings = useMemo(
    () => findSimilarWordPairs(samples, words, 0.72),
    [samples, words],
  );

  const handleSaveThreshold = async () => {
    const saved = await saveVoiceSettings({
      ...voiceSettings,
      matchThreshold: threshold,
      marginThreshold,
    });
    onVoiceSettingsChange(saved);
    flashSaved(t.saved);
  };

  const handleDraftLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalInput.trim()) return;
    const draft = draftLessonFromGoal(child.profile.id, goalInput, words, lang);
    const saved = await saveLessonDraft(draft);
    onLessonDraftsChange([saved, ...lessonDrafts]);
    setGoalInput('');
  };

  const handleApproveDraft = async (draft: LessonDraft) => {
    const saved = await saveLessonDraft({
      ...draft,
      approved: true,
      approvedAt: Date.now(),
    });
    onLessonDraftsChange(lessonDrafts.map((d) => (d.id === saved.id ? saved : d)));
  };

  const handleDeleteDraft = async (id: string) => {
    await deleteLessonDraft(id);
    onLessonDraftsChange(lessonDrafts.filter((d) => d.id !== id));
  };

  const handleSavePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await saveVoiceSettings({
      ...voiceSettings,
      studentCode: studentCode.trim() || voiceSettings.studentCode,
      consentSigned,
      consentDate: consentDate || undefined,
      consentGuardian: consentGuardian.trim() || undefined,
      researchAudioAllowed,
    });
    onVoiceSettingsChange(saved);
    flashSaved(t.saved);
  };

  const handleDeleteAllRecordings = async () => {
    if (!window.confirm(t.deleteRecordingsConfirm)) return;
    await deleteAllRecordingsForChild(child.profile.id);
    onRecordingsDeleted();
    flashSaved(t.deletedBanner);
  };

  const handleSaveSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!survey) return;
    const saved = await saveSchoolSurvey(survey);
    setSurvey(saved);
    flashSaved(t.saved);
  };

  const toggleSurveyLang = (l: SupportedLanguage) => {
    if (!survey) return;
    const exists = survey.homeLanguages.includes(l);
    setSurvey({
      ...survey,
      homeLanguages: exists
        ? survey.homeLanguages.filter((item) => item !== l)
        : [...survey.homeLanguages, l],
    });
  };

  return (
    <div className="page-container stack-md">
      <div className="row-between">
        <button type="button" className="btn btn-compact" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{dict.nav.back}</span>
        </button>

        {savedNotice && (
          <span className="chip chip-calm" role="status" aria-live="polite">
            <Check size={15} aria-hidden="true" />
            <span>{savedNotice}</span>
          </span>
        )}
      </div>

      <div>
        <h1 className="page-title">{t.title}</h1>
        <p className="page-subtitle">
          {t.subtitle} ({child.profile.nickname} · {voiceSettings.studentCode})
        </p>
      </div>

      {/* Tabs */}
      <div className="tab-bar" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'voice'}
          className={`btn btn-compact ${tab === 'voice' ? 'btn-primary' : ''}`}
          onClick={() => setTab('voice')}
        >
          <Mic size={16} aria-hidden="true" />
          <span>{t.tabVoice}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'lesson'}
          className={`btn btn-compact ${tab === 'lesson' ? 'btn-primary' : ''}`}
          onClick={() => setTab('lesson')}
        >
          <Sparkles size={16} aria-hidden="true" />
          <span>{t.tabLesson}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'privacy'}
          className={`btn btn-compact ${tab === 'privacy' ? 'btn-primary' : ''}`}
          onClick={() => setTab('privacy')}
        >
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{t.tabPrivacy}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'survey'}
          className={`btn btn-compact ${tab === 'survey' ? 'btn-primary' : ''}`}
          onClick={() => setTab('survey')}
        >
          <ClipboardCheck size={16} aria-hidden="true" />
          <span>{t.tabSurvey}</span>
        </button>
      </div>

      {/* VOICE TEST TAB */}
      {tab === 'voice' && (
        <div className="stack-md">
          <div className="card stack-sm">
            <h2 className="section-title" style={{ margin: 0 }}>{t.thresholdTitle}</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92em' }}>{t.thresholdBody}</p>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="hub-threshold">{t.thresholdLabel}</label>
                <span>{Math.round(threshold * 100)}%</span>
              </div>
              <input
                id="hub-threshold"
                type="range"
                min={0.45}
                max={0.92}
                step={0.01}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
              />
            </div>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="hub-margin">{t.marginLabel}</label>
                <span>{Math.round(marginThreshold * 100)}%</span>
              </div>
              <input
                id="hub-margin"
                type="range"
                min={0.02}
                max={0.2}
                step={0.01}
                value={marginThreshold}
                onChange={(e) => setMarginThreshold(Number(e.target.value))}
              />
            </div>

            <div>
              <button type="button" className="btn btn-primary btn-compact" onClick={handleSaveThreshold}>
                <Check size={16} aria-hidden="true" />
                <span>{t.saveThreshold}</span>
              </button>
            </div>
          </div>

          <div className="card stack-sm">
            <h2 className="section-title" style={{ margin: 0 }}>{t.evalTitle}</h2>
            {evalResult.totalSamples < 2 ? (
              <p className="muted" style={{ margin: 0 }}>{t.evalNeedMore}</p>
            ) : (
              <div className="metrics-grid">
                <div className={`metric-card ${evalResult.agreementPct >= 80 ? 'is-good' : ''}`}>
                  <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
                    Agreement (target ≥ 80%)
                  </span>
                  <span className="metric-value">{evalResult.agreementPct}%</span>
                  <span className="muted" style={{ fontSize: '0.8em' }}>
                    {evalResult.acceptedCorrect} / {evalResult.totalSamples} samples
                  </span>
                </div>
                <div className={`metric-card ${evalResult.wrongAcceptedPct < 10 ? 'is-good' : ''}`}>
                  <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
                    Wrong accepted (target &lt; 10%)
                  </span>
                  <span className="metric-value">{evalResult.wrongAcceptedPct}%</span>
                  <span className="muted" style={{ fontSize: '0.8em' }}>
                    {evalResult.acceptedWrong} false accepts
                  </span>
                </div>
                <div className="metric-card">
                  <span className="muted" style={{ fontSize: '0.84em', fontWeight: 600 }}>
                    Sent to Teacher Tap
                  </span>
                  <span className="metric-value">{evalResult.unsurePct}%</span>
                  <span className="muted" style={{ fontSize: '0.8em' }}>
                    {evalResult.unsureCount} unsure
                  </span>
                </div>
              </div>
            )}

            {similarWarnings.length > 0 && (
              <div className="warning-banner stack-sm" role="alert">
                <strong className="row-wrap">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>{dict.myWords.similarWarningTitle}</span>
                </strong>
                <div className="row-wrap">
                  {similarWarnings.map((w, idx) => (
                    <span key={idx} className="chip">
                      {w.wordALabel} ↔ {w.wordBLabel} ({Math.round(w.similarity * 100)}%)
                    </span>
                  ))}
                </div>
              </div>
            )}

            <p className="muted" style={{ margin: 0, fontSize: '0.84em' }}>{t.matcherNote}</p>
          </div>
        </div>
      )}

      {/* LESSON HELPER TAB */}
      {tab === 'lesson' && (
        <div className="stack-md">
          <form className="card stack-sm" onSubmit={handleDraftLesson}>
            <h2 className="section-title" style={{ margin: 0 }}>{t.lessonTitle}</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.92em' }}>{t.lessonBody}</p>
            <label htmlFor="lesson-goal-input" style={{ fontWeight: 600, fontSize: '0.9em' }}>
              {t.lessonGoalLabel}
            </label>
            <textarea
              id="lesson-goal-input"
              className="textarea-input"
              placeholder={t.lessonGoalPlaceholder}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
            />
            <div className="row-between">
              <button type="submit" className="btn btn-primary btn-compact">
                <Sparkles size={16} aria-hidden="true" />
                <span>{t.draftLesson}</span>
              </button>
              <span className="muted" style={{ fontSize: '0.82em' }}>{t.lessonNotice}</span>
            </div>
          </form>

          {lessonDrafts.map((draft) => (
            <div key={draft.id} className="card stack-sm">
              <div className="row-between">
                <div>
                  <strong style={{ fontSize: '1.1em' }}>{draft.title}</strong>
                  <div className="muted" style={{ fontSize: '0.85em' }}>
                    Goal: {draft.goalText} · ~{draft.durationMinutes} min
                  </div>
                </div>
                {draft.approved && (
                  <span className="chip chip-calm">
                    <Check size={14} aria-hidden="true" />
                    <span>{t.approvedBadge}</span>
                  </span>
                )}
              </div>

              <p style={{ margin: 0 }}>{draft.scenario}</p>
              <div className="row-wrap">
                {draft.targetWords.map((w, idx) => (
                  <span key={idx} className="chip chip-primary">
                    {w}
                  </span>
                ))}
              </div>
              <div className="card-subtle stack-sm" style={{ fontSize: '0.9em' }}>
                <div><strong>Teacher script:</strong> {draft.teacherScript}</div>
                <div><strong>Visual cue:</strong> {draft.visualCue}</div>
                <div><strong>Carry-over tip:</strong> {draft.carryOverTip}</div>
              </div>

              <div className="row-wrap">
                {!draft.approved ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-compact"
                    onClick={() => handleApproveDraft(draft)}
                  >
                    <Check size={16} aria-hidden="true" />
                    <span>{t.approveLesson}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-compact"
                    onClick={() => onLaunchLesson(draft)}
                  >
                    <Play size={16} aria-hidden="true" />
                    <span>{t.launchLesson}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => handleDeleteDraft(draft.id)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>{t.deleteDraft}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PRIVACY & CONSENT TAB */}
      {tab === 'privacy' && (
        <div className="stack-md">
          <form className="card stack-sm" onSubmit={handleSavePrivacy}>
            <h2 className="section-title" style={{ margin: 0 }}>{t.privacyTitle}</h2>
            <p className="muted" style={{ margin: 0, fontSize: '0.9em' }}>{t.privacyNote}</p>

            <div style={{ maxWidth: 320 }}>
              <label htmlFor="privacy-code" style={{ fontWeight: 600, fontSize: '0.9em' }}>
                {t.studentCodeLabel}
              </label>
              <input
                id="privacy-code"
                className="text-input"
                value={studentCode}
                onChange={(e) => setStudentCode(e.target.value)}
                maxLength={16}
              />
            </div>

            <button
              type="button"
              className="toggle-row"
              aria-pressed={consentSigned}
              onClick={() => setConsentSigned((v) => !v)}
            >
              <span>{t.consentSignedLabel}</span>
              <span className="toggle-pill" aria-hidden="true" />
            </button>

            <div className="row-wrap">
              <div style={{ flex: 1, minWidth: 200 }}>
                <label htmlFor="privacy-guardian" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                  {t.consentGuardianLabel}
                </label>
                <input
                  id="privacy-guardian"
                  className="text-input"
                  value={consentGuardian}
                  onChange={(e) => setConsentGuardian(e.target.value)}
                  placeholder="e.g. Parent (R.K.)"
                />
              </div>
              <div style={{ minWidth: 180 }}>
                <label htmlFor="privacy-date" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                  {t.consentDateLabel}
                </label>
                <input
                  id="privacy-date"
                  type="date"
                  className="text-input"
                  value={consentDate}
                  onChange={(e) => setConsentDate(e.target.value)}
                />
              </div>
            </div>

            <button
              type="button"
              className="toggle-row"
              aria-pressed={researchAudioAllowed}
              onClick={() => setResearchAudioAllowed((v) => !v)}
            >
              <span>{t.researchAudioLabel}</span>
              <span className="toggle-pill" aria-hidden="true" />
            </button>

            <div className="row-between" style={{ marginTop: 6 }}>
              <button type="submit" className="btn btn-primary btn-compact">
                <Check size={16} aria-hidden="true" />
                <span>{t.savePrivacy}</span>
              </button>

              <button
                type="button"
                className="btn btn-compact"
                onClick={handleDeleteAllRecordings}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>{t.deleteRecordings}</span>
              </button>
            </div>
          </form>

          <div className="card-subtle stack-sm">
            <h3 className="section-title" style={{ margin: 0 }}>{t.outOfScopeTitle}</h3>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {OUT_OF_SCOPE_ITEMS.map((item, idx) => (
                <li key={idx} style={{ marginBottom: 4 }}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* SCHOOL SURVEY TAB */}
      {tab === 'survey' && survey && (
        <form className="card stack-sm" onSubmit={handleSaveSurvey}>
          <h2 className="section-title" style={{ margin: 0 }}>{t.surveyTitle}</h2>
          <p className="muted" style={{ margin: 0, fontSize: '0.9em' }}>{t.surveyBody}</p>

          <div className="row-wrap">
            <div style={{ flex: 1, minWidth: 220 }}>
              <label htmlFor="survey-school" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                School name (local only)
              </label>
              <input
                id="survey-school"
                className="text-input"
                value={survey.schoolName}
                onChange={(e) => setSurvey({ ...survey, schoolName: e.target.value })}
              />
            </div>
            <div style={{ minWidth: 160 }}>
              <label htmlFor="survey-count" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                Unclear-speech students
              </label>
              <input
                id="survey-count"
                type="number"
                min={0}
                className="text-input"
                value={survey.unclearSpeechCount}
                onChange={(e) =>
                  setSurvey({ ...survey, unclearSpeechCount: Number(e.target.value) })
                }
              />
            </div>
            <div style={{ minWidth: 160 }}>
              <label htmlFor="survey-ratio" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                Students per teacher
              </label>
              <input
                id="survey-ratio"
                type="number"
                min={1}
                className="text-input"
                value={survey.studentsPerTeacher}
                onChange={(e) =>
                  setSurvey({ ...survey, studentsPerTeacher: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="row-wrap">
            <div style={{ minWidth: 220, flex: 1 }}>
              <label htmlFor="survey-profile" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                Mostly found in survey
              </label>
              <select
                id="survey-profile"
                className="text-input"
                value={survey.primaryProfile}
                onChange={(e) =>
                  setSurvey({
                    ...survey,
                    primaryProfile: e.target.value as SchoolSurveyRecord['primaryProfile'],
                  })
                }
              >
                <option value="unclear-speech">Mostly unclear but present speech</option>
                <option value="non-speaking">Mostly non-speaking students</option>
                <option value="deaf">Mostly deaf students</option>
                <option value="blind">Mostly blind students</option>
                <option value="dyslexic">Mostly dyslexic students</option>
              </select>
            </div>
            <div style={{ minWidth: 180 }}>
              <label htmlFor="survey-net" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                Internet reliability
              </label>
              <select
                id="survey-net"
                className="text-input"
                value={survey.internetAccess}
                onChange={(e) =>
                  setSurvey({
                    ...survey,
                    internetAccess: e.target.value as SchoolSurveyRecord['internetAccess'],
                  })
                }
              >
                <option value="reliable">Reliable</option>
                <option value="patchy">Patchy</option>
                <option value="none">No regular internet</option>
              </select>
            </div>
            <div style={{ minWidth: 180 }}>
              <label htmlFor="survey-mins" style={{ fontWeight: 600, fontSize: '0.88em' }}>
                Weekly record-keeping (min)
              </label>
              <input
                id="survey-mins"
                type="number"
                min={0}
                className="text-input"
                value={survey.weeklyRecordMinutes}
                onChange={(e) =>
                  setSurvey({ ...survey, weeklyRecordMinutes: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 600, fontSize: '0.88em', marginBottom: 6 }}>
              Home languages
            </div>
            <div className="row-wrap">
              {(['kn', 'hi', 'en'] as SupportedLanguage[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  className={`btn btn-compact ${survey.homeLanguages.includes(l) ? 'btn-primary' : ''}`}
                  onClick={() => toggleSurveyLang(l)}
                >
                  {dict.languages[l]}
                </button>
              ))}
            </div>
          </div>

          <div className="gentle-banner">
            <strong>Recommendation:</strong>
            <span>
              {SURVEY_RECOMMENDATIONS[survey.primaryProfile]}
              {survey.internetAccess === 'none'
                ? ' Design for one offline shared device first.'
                : ''}
              {survey.unclearSpeechCount >= 5
                ? ' (Meets 5+ student threshold.)'
                : ' (Confirm at least 5 students.)'}
            </span>
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-compact">
              <Check size={16} aria-hidden="true" />
              <span>{t.saveSurvey}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
