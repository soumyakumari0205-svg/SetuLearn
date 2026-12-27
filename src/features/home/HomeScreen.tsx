import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Lock,
  MessageCircle,
  Pencil,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  INTEREST_OPTIONS,
  type ChildWithConfig,
  type InterestId,
  type LessonDraft,
} from '../../db/schema';
import type { TranslationDict } from '../../i18n/en';
import { isOfflineVoiceAvailable } from '../../lib/speech';
import { AvatarArt } from '../../components/ui/Avatars';

interface HomeScreenProps {
  dict: TranslationDict;
  child: ChildWithConfig;
  wordCount: number;
  sampleCount: number;
  approvedLessons: LessonDraft[];
  onOpenTalkAndDo: (lesson?: LessonDraft) => void;
  onOpenMyWords: () => void;
  onOpenGoalRecord: () => void;
  onOpenTeacherHub: () => void;
  onEditPassport: () => void;
  onOpenMyLook: () => void;
  onListen: () => void;
}

export function HomeScreen({
  dict,
  child,
  wordCount,
  sampleCount,
  approvedLessons,
  onOpenTalkAndDo,
  onOpenMyWords,
  onOpenGoalRecord,
  onOpenTeacherHub,
  onEditPassport,
  onOpenMyLook,
  onListen,
}: HomeScreenProps) {
  const { profile, passport } = child;
  const [voiceAvailable, setVoiceAvailable] = useState(() =>
    isOfflineVoiceAvailable(passport.needs.language),
  );

  useEffect(() => {
    const check = () => setVoiceAvailable(isOfflineVoiceAvailable(passport.needs.language));
    check();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', check);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check);
    }
  }, [passport.needs.language]);

  const getInterestLabel = (id: InterestId) => {
    const found = INTEREST_OPTIONS.find((item) => item.id === id);
    if (!found) return id;
    const key = found.labelKey.split('.')[1] as keyof TranslationDict['interests'];
    return dict.interests[key];
  };

  return (
    <div className="page-container stack-md">
      <div className="card">
        <div className="row-between">
          <div className="row-wrap" style={{ gap: 16 }}>
            <AvatarArt id={profile.avatarId} size={76} />
            <div>
              <h1 className="page-title" style={{ marginBottom: 4 }}>
                {dict.home.greeting}, {profile.nickname}!
              </h1>
              <p className="page-subtitle">{dict.home.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-compact"
            onClick={onListen}
            data-scan-item="true"
          >
            <Volume2 size={18} aria-hidden="true" />
            <span>{dict.nav.listen}</span>
          </button>
        </div>

        {passport.inputMethod === 'switch' && (
          <div className="gentle-banner" style={{ marginTop: 16 }}>
            <span>{dict.home.switchActive}</span>
          </div>
        )}
      </div>

      {/* Main SwaraSetu Hub */}
      <div className="hub-grid">
        <button
          type="button"
          className="card card-interactive hub-card"
          onClick={() => onOpenTalkAndDo()}
          data-scan-item="true"
        >
          <span className="hub-icon-wrap">
            <MessageCircle size={26} aria-hidden="true" />
          </span>
          <strong style={{ fontSize: '1.2em' }}>{dict.home.talkAndDo}</strong>
          <span className="muted" style={{ fontSize: '0.88em' }}>
            {dict.home.talkAndDoDesc}
          </span>
        </button>

        <button
          type="button"
          className="card card-interactive hub-card"
          onClick={onOpenMyWords}
          data-scan-item="true"
        >
          <span className="hub-icon-wrap is-calm">
            <BookOpen size={26} aria-hidden="true" />
          </span>
          <strong style={{ fontSize: '1.2em' }}>{dict.home.myWords}</strong>
          <span className="muted" style={{ fontSize: '0.88em' }}>
            {dict.home.myWordsDesc}
          </span>
          <span className="chip chip-calm">
            {wordCount} {dict.home.wordsCount} · {sampleCount} {dict.home.samplesCount}
          </span>
        </button>

        <button
          type="button"
          className="card card-interactive hub-card focus-dim"
          onClick={onOpenGoalRecord}
          data-scan-item="true"
        >
          <span className="hub-icon-wrap is-accent">
            <BarChart3 size={26} aria-hidden="true" />
          </span>
          <strong style={{ fontSize: '1.2em' }}>{dict.home.goalRecord}</strong>
          <span className="muted" style={{ fontSize: '0.88em' }}>
            {dict.home.goalRecordDesc}
          </span>
        </button>

        <button
          type="button"
          className="card card-interactive hub-card focus-hide"
          onClick={onOpenTeacherHub}
          data-scan-item="true"
        >
          <span className="hub-icon-wrap">
            <Lock size={24} aria-hidden="true" />
          </span>
          <strong style={{ fontSize: '1.2em' }}>{dict.home.teacherHub}</strong>
          <span className="muted" style={{ fontSize: '0.88em' }}>
            {dict.home.teacherHubDesc}
          </span>
        </button>
      </div>

      {/* Approved Teacher Lesson Helper Activities */}
      {approvedLessons.length > 0 && (
        <div className="card stack-sm">
          <h2 className="section-title" style={{ margin: 0 }}>
            <Sparkles size={20} aria-hidden="true" />
            <span>{dict.home.approvedActivities}</span>
          </h2>
          <div className="stack-sm">
            {approvedLessons.map((lesson) => (
              <div key={lesson.id} className="sample-row">
                <div>
                  <strong>{lesson.title}</strong>
                  <div className="muted" style={{ fontSize: '0.84em' }}>
                    {lesson.targetWords.join(' · ')} · ~{lesson.durationMinutes} min
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-compact"
                  onClick={() => onOpenTalkAndDo(lesson)}
                  data-scan-item="true"
                >
                  <Play size={15} aria-hidden="true" />
                  <span>{dict.home.startActivity}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary card of active Passport */}
      <div className="card stack-sm focus-hide">
        <div className="row-between">
          <h2 className="section-title" style={{ margin: 0 }}>
            <Sparkles size={20} aria-hidden="true" />
            <span>{dict.home.passportSummary}</span>
          </h2>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-compact btn-accent"
              onClick={onOpenMyLook}
              data-scan-item="true"
            >
              {dict.nav.myLook}
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={onEditPassport}
              data-scan-item="true"
            >
              <Pencil size={16} aria-hidden="true" />
              <span>{dict.home.openPassport}</span>
            </button>
          </div>
        </div>

        <div className="row-wrap" style={{ marginTop: 6 }}>
          <span className="chip chip-primary">
            {dict.home.inputMethod}:{' '}
            {passport.inputMethod === 'switch'
              ? `${dict.passport.inputSwitch} (${(passport.switchSpeedMs / 1000).toFixed(1)}s)`
              : passport.inputMethod === 'head'
                ? dict.passport.inputHead
                : dict.passport.inputTouch}
          </span>
          <span className="chip">
            {dict.home.language}: {dict.languages[passport.needs.language]}
          </span>
          <span className="chip chip-calm">
            {dict.home.voiceStatus}:{' '}
            {voiceAvailable ? dict.passport.voiceAvailable : dict.passport.voiceMissing}
          </span>
        </div>

        <div className="row-wrap" style={{ marginTop: 6 }}>
          {passport.interests.map((id) => (
            <span key={id} className="chip">
              {getInterestLabel(id)}
            </span>
          ))}
        </div>
      </div>

      {/* Pitch & session reminder */}
      <div className="card-subtle stack-sm focus-hide">
        <strong>{dict.home.phaseNote}</strong>
        <span className="muted">{dict.home.comingNext}</span>
      </div>
    </div>
  );
}
