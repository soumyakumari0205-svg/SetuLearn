import { useEffect, useState } from 'react';
import {
  Apple,
  ArrowLeft,
  Car,
  Check,
  Eye,
  Hand,
  Headphones,
  Image as ImageIcon,
  Layers,
  PawPrint,
  Radio,
  ScanFace,
  Shapes,
  Sparkles,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  INTEREST_OPTIONS,
  type AvatarId,
  type ChildProfile,
  type ChildWithConfig,
  type InputMethod,
  type InterestId,
  type LearningPassport,
  type PassportNeeds,
  type SupportedLanguage,
} from '../../db/schema';
import { makeId } from '../../db/repos/profiles';
import { getDict } from '../../i18n';
import { isOfflineVoiceAvailable } from '../../lib/speech';
import { AVATAR_OPTIONS, AvatarArt } from '../../components/ui/Avatars';

interface PassportScreenProps {
  existing?: ChildWithConfig | null;
  onSave: (
    profile: ChildProfile,
    passport: LearningPassport,
    resetLook: boolean,
    startImmediately: boolean,
  ) => void;
  onDelete?: (childId: string) => void;
  onCancel: () => void;
}

const INTEREST_ICONS: Record<InterestId, React.ReactNode> = {
  animals: <PawPrint size={24} aria-hidden="true" />,
  vehicles: <Car size={24} aria-hidden="true" />,
  fruits: <Apple size={24} aria-hidden="true" />,
  nature: <Trees size={24} aria-hidden="true" />,
  objects: <Layers size={24} aria-hidden="true" />,
  shapes: <Shapes size={24} aria-hidden="true" />,
};

export function PassportScreen({
  existing,
  onSave,
  onDelete,
  onCancel,
}: PassportScreenProps) {
  const [nickname, setNickname] = useState(existing?.profile.nickname ?? '');
  const [avatarId, setAvatarId] = useState<AvatarId>(existing?.profile.avatarId ?? 'sunny');
  const [inputMethod, setInputMethod] = useState<InputMethod>(
    existing?.passport.inputMethod ?? 'touch',
  );
  const [switchSpeedMs, setSwitchSpeedMs] = useState<number>(
    existing?.passport.switchSpeedMs ?? 1800,
  );
  const [needs, setNeeds] = useState<PassportNeeds>(
    existing?.passport.needs ?? {
      largeText: false,
      highContrast: false,
      lessMotion: false,
      audio: true,
      pictureSymbols: true,
      language: 'en',
    },
  );
  const [interests, setInterests] = useState<InterestId[]>(
    existing?.passport.interests ?? ['animals', 'vehicles'],
  );
  const [resetLook, setResetLook] = useState(!existing);
  const [voiceReady, setVoiceReady] = useState(false);

  const dict = getDict(needs.language);
  const p = dict.passport;

  useEffect(() => {
    const check = () => setVoiceReady(isOfflineVoiceAvailable(needs.language));
    check();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', check);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check);
    }
  }, [needs.language]);

  const toggleInterest = (id: InterestId) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleNeed = (key: keyof Omit<PassportNeeds, 'language'>) => {
    setNeeds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (startImmediately: boolean) => {
    const cleanName = nickname.trim() || 'Friend';
    const now = Date.now();
    const id = existing?.profile.id ?? makeId('child');

    const profile: ChildProfile = {
      id,
      nickname: cleanName,
      avatarId,
      createdAt: existing?.profile.createdAt ?? now,
      updatedAt: now,
    };

    const passport: LearningPassport = {
      childId: id,
      inputMethod,
      switchSpeedMs,
      needs,
      interests: interests.length ? interests : ['animals'],
      updatedAt: now,
    };

    onSave(profile, passport, resetLook, startImmediately);
  };

  // Preview inline styles reflecting live Passport defaults
  const previewTheme = needs.highContrast
    ? {
        background: '#FFFFFF',
        color: '#000000',
        border: '3px solid #000000',
      }
    : {
        background: 'var(--surface)',
        color: 'var(--ink)',
        border: '2px solid var(--border)',
      };

  const previewBtnBg = needs.highContrast ? '#003A8C' : 'var(--primary)';

  const getInterestLabel = (id: InterestId) => {
    const found = INTEREST_OPTIONS.find((item) => item.id === id);
    if (!found) return id;
    const key = found.labelKey.split('.')[1] as keyof typeof dict.interests;
    return dict.interests[key];
  };

  return (
    <div className="page-container">
      <div className="row-wrap" style={{ marginBottom: 14 }}>
        <button type="button" className="btn btn-compact" onClick={onCancel}>
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{dict.nav.back}</span>
        </button>
      </div>

      <h1 className="page-title">{existing ? p.titleEdit : p.titleNew}</h1>
      <p className="page-subtitle" style={{ marginBottom: 22 }}>
        {p.subtitle}
      </p>

      <div className="passport-layout">
        {/* Form Column */}
        <div className="stack-md">
          {/* Nickname & Avatar */}
          <section className="card stack-sm">
            <label htmlFor="passport-nickname" className="section-title">
              {p.nicknameLabel}
            </label>
            <input
              id="passport-nickname"
              type="text"
              className="text-input"
              placeholder={p.nicknamePlaceholder}
              value={nickname}
              maxLength={32}
              onChange={(e) => setNickname(e.target.value)}
            />

            <div className="section-title" style={{ marginTop: 10 }}>
              {p.avatarLabel}
            </div>
            <div className="row-wrap">
              {AVATAR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`option-tile ${avatarId === opt.id ? 'selected' : ''}`}
                  style={{ minWidth: 82, minHeight: 82, padding: 8 }}
                  aria-pressed={avatarId === opt.id}
                  onClick={() => setAvatarId(opt.id)}
                >
                  <AvatarArt id={opt.id} size={46} />
                  <span style={{ fontSize: '0.78em' }}>{opt.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Input Method (Teacher Only) */}
          <section className="card stack-sm">
            <div className="section-title">
              <Hand size={20} aria-hidden="true" />
              <span>{p.inputLabel}</span>
            </div>

            <div className="stack-sm">
              <button
                type="button"
                className="toggle-row"
                aria-pressed={inputMethod === 'touch'}
                onClick={() => setInputMethod('touch')}
              >
                <div className="row-wrap" style={{ gap: 12, alignItems: 'flex-start' }}>
                  <Hand size={22} aria-hidden="true" />
                  <div>
                    <div>{p.inputTouch}</div>
                    <div className="muted" style={{ fontSize: '0.84em', fontWeight: 400 }}>
                      {p.inputTouchDesc}
                    </div>
                  </div>
                </div>
                {inputMethod === 'touch' && <Check size={20} aria-hidden="true" />}
              </button>

              <button
                type="button"
                className="toggle-row"
                aria-pressed={inputMethod === 'switch'}
                onClick={() => setInputMethod('switch')}
              >
                <div className="row-wrap" style={{ gap: 12, alignItems: 'flex-start' }}>
                  <Radio size={22} aria-hidden="true" />
                  <div>
                    <div>{p.inputSwitch}</div>
                    <div className="muted" style={{ fontSize: '0.84em', fontWeight: 400 }}>
                      {p.inputSwitchDesc}
                    </div>
                  </div>
                </div>
                {inputMethod === 'switch' && <Check size={20} aria-hidden="true" />}
              </button>

              {inputMethod === 'switch' && (
                <div className="card-subtle stack-sm">
                  <div className="range-header">
                    <label htmlFor="switch-speed-slider">{p.switchSpeed}</label>
                    <span>{(switchSpeedMs / 1000).toFixed(1)} s</span>
                  </div>
                  <input
                    id="switch-speed-slider"
                    type="range"
                    min={800}
                    max={3500}
                    step={100}
                    value={switchSpeedMs}
                    onChange={(e) => setSwitchSpeedMs(Number(e.target.value))}
                  />
                  <div className="muted" style={{ fontSize: '0.84em' }}>
                    {p.switchSpeedHint}
                  </div>
                </div>
              )}

              <button
                type="button"
                className="toggle-row"
                aria-pressed={inputMethod === 'head'}
                onClick={() => setInputMethod('head')}
              >
                <div className="row-wrap" style={{ gap: 12, alignItems: 'flex-start' }}>
                  <ScanFace size={22} aria-hidden="true" />
                  <div>
                    <div>{p.inputHead}</div>
                    <div className="muted" style={{ fontSize: '0.84em', fontWeight: 400 }}>
                      {p.inputHeadDesc}
                    </div>
                  </div>
                </div>
                {inputMethod === 'head' && <Check size={20} aria-hidden="true" />}
              </button>
            </div>
          </section>

          {/* Helpful Needs & Language */}
          <section className="card stack-sm">
            <div className="section-title">
              <Sparkles size={20} aria-hidden="true" />
              <span>{p.needsLabel}</span>
            </div>

            <div className="stack-sm">
              <button
                type="button"
                className="toggle-row"
                aria-pressed={needs.largeText}
                onClick={() => toggleNeed('largeText')}
              >
                <span>{p.needLargeText}</span>
                <span className="toggle-pill" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="toggle-row"
                aria-pressed={needs.highContrast}
                onClick={() => toggleNeed('highContrast')}
              >
                <span>{p.needHighContrast}</span>
                <span className="toggle-pill" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="toggle-row"
                aria-pressed={needs.lessMotion}
                onClick={() => toggleNeed('lessMotion')}
              >
                <span>{p.needLessMotion}</span>
                <span className="toggle-pill" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="toggle-row"
                aria-pressed={needs.audio}
                onClick={() => toggleNeed('audio')}
              >
                <span className="row-wrap">
                  <Headphones size={18} aria-hidden="true" />
                  <span>{p.needAudio}</span>
                </span>
                <span className="toggle-pill" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="toggle-row"
                aria-pressed={needs.pictureSymbols}
                onClick={() => toggleNeed('pictureSymbols')}
              >
                <span className="row-wrap">
                  <ImageIcon size={18} aria-hidden="true" />
                  <span>{p.needSymbols}</span>
                </span>
                <span className="toggle-pill" aria-hidden="true" />
              </button>
            </div>

            <div style={{ marginTop: 10 }}>
              <div className="section-title">{p.languageLabel}</div>
              <div className="row-wrap">
                {(['en', 'hi', 'kn'] as SupportedLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    className={`btn btn-compact ${needs.language === lang ? 'btn-primary' : ''}`}
                    aria-pressed={needs.language === lang}
                    onClick={() => setNeeds((prev) => ({ ...prev, language: lang }))}
                  >
                    {dict.languages[lang]}
                  </button>
                ))}
              </div>
              <div className="muted" style={{ fontSize: '0.84em', marginTop: 8 }}>
                {voiceReady ? `✓ ${p.voiceAvailable}` : `ℹ ${p.voiceMissing}`}
              </div>
            </div>
          </section>

          {/* Interests */}
          <section className="card stack-sm">
            <div className="section-title">{p.interestsLabel}</div>
            <p className="muted" style={{ margin: '0 0 6px', fontSize: '0.9em' }}>
              {p.interestsHint}
            </p>
            <div className="option-grid">
              {INTEREST_OPTIONS.map((item) => {
                const selected = interests.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`option-tile ${selected ? 'selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => toggleInterest(item.id)}
                  >
                    {INTEREST_ICONS[item.id]}
                    <span>{getInterestLabel(item.id)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {existing && (
            <label
              className="card-subtle row-wrap"
              style={{ cursor: 'pointer', fontSize: '0.92em', fontWeight: 600 }}
            >
              <input
                type="checkbox"
                checked={resetLook}
                onChange={(e) => setResetLook(e.target.checked)}
                style={{ width: 20, height: 20 }}
              />
              <span>{p.resetLookCheckbox}</span>
            </label>
          )}

          {/* Actions */}
          <div className="row-between">
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSubmit(true)}
              >
                <Check size={20} aria-hidden="true" />
                <span>{p.saveStart}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => handleSubmit(false)}
              >
                {p.saveOnly}
              </button>
              <button type="button" className="btn" onClick={onCancel}>
                {p.cancel}
              </button>
            </div>

            {existing && onDelete && (
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  if (window.confirm(p.deleteConfirm)) {
                    onDelete(existing.profile.id);
                  }
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>{p.deleteProfile}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Preview Column */}
        <aside className="preview-sticky">
          <div className="card stack-sm" style={previewTheme}>
            <div className="row-wrap" style={{ fontSize: '0.82em', fontWeight: 700 }}>
              <Eye size={16} aria-hidden="true" />
              <span>{p.previewTitle}</span>
            </div>
            <p style={{ margin: 0, fontSize: '0.86em', opacity: 0.8 }}>{p.previewSub}</p>

            <div
              style={{
                borderRadius: 18,
                padding: 18,
                border: needs.highContrast ? '2.5px solid #000' : '2px solid var(--border)',
                background: needs.highContrast ? '#F7F7F7' : 'var(--bg)',
                fontSize: needs.largeText ? '1.18em' : '1em',
                transition: needs.lessMotion ? 'none' : 'all 200ms ease',
              }}
            >
              <div className="row-wrap" style={{ gap: 12, marginBottom: 14 }}>
                <AvatarArt id={avatarId} size={needs.largeText ? 60 : 48} />
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {dict.home.greeting}, {nickname.trim() || 'Friend'}!
                  </div>
                  <div style={{ fontSize: '0.8em', opacity: 0.8 }}>
                    {needs.audio ? (
                      <span className="row-wrap" style={{ gap: 4 }}>
                        <Volume2 size={14} aria-hidden="true" /> {dict.nav.listen}
                      </span>
                    ) : (
                      <span className="row-wrap" style={{ gap: 4 }}>
                        <VolumeX size={14} aria-hidden="true" /> {dict.myLook.soundOff}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <p style={{ margin: '0 0 14px', fontWeight: 600 }}>
                {p.previewSamplePrompt}
              </p>

              <div className="row-wrap" style={{ marginBottom: 14 }}>
                {(interests.length ? interests : ['animals' as InterestId])
                  .slice(0, 3)
                  .map((id) => (
                    <span
                      key={id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: needs.largeText ? '8px 14px' : '6px 10px',
                        borderRadius: 999,
                        border: needs.highContrast ? '2px solid #000' : '1.5px solid var(--border)',
                        background: '#FFFFFF',
                        color: '#111111',
                        fontSize: '0.82em',
                        fontWeight: 600,
                      }}
                    >
                      {needs.pictureSymbols && INTEREST_ICONS[id]}
                      <span>{getInterestLabel(id)}</span>
                    </span>
                  ))}
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: needs.largeText ? '14px 24px' : '10px 18px',
                  borderRadius: 999,
                  background: previewBtnBg,
                  color: '#FFFFFF',
                  fontWeight: 700,
                  border: inputMethod === 'switch' ? '4px solid #D97706' : 'none',
                }}
              >
                <Check size={18} aria-hidden="true" />
                <span>{p.previewSampleBtn}</span>
              </div>

              {inputMethod === 'switch' && (
                <div style={{ marginTop: 10, fontSize: '0.78em', fontWeight: 600 }}>
                  {dict.scan.active}: {(switchSpeedMs / 1000).toFixed(1)}s
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
