import { Check, Eye, Lock, RotateCcw, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import {
  THEME_OPTIONS,
  type FontChoice,
  type LookSnapshot,
  type MotionMode,
  type ThemeId,
} from '../../db/schema';
import type { TranslationDict } from '../../i18n/en';

interface MyLookDrawerProps {
  open: boolean;
  dict: TranslationDict;
  look: LookSnapshot;
  canUndo: boolean;
  onChange: (patch: Partial<LookSnapshot>) => void;
  onUndo: () => void;
  onReset: () => void;
  onClose: () => void;
}

const FONT_OPTIONS: { id: FontChoice; previewFont: string; key: keyof TranslationDict['myLook'] }[] = [
  {
    id: 'system',
    previewFont: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    key: 'fontSystem',
  },
  { id: 'lexend', previewFont: "'Lexend', sans-serif", key: 'fontLexend' },
  { id: 'opendyslexic', previewFont: "'OpenDyslexic', sans-serif", key: 'fontDyslexic' },
];

const MOTION_OPTIONS: { id: MotionMode; key: keyof TranslationDict['myLook'] }[] = [
  { id: 'full', key: 'motionFull' },
  { id: 'reduced', key: 'motionReduced' },
  { id: 'minimal', key: 'motionMinimal' },
];

export function MyLookDrawer({
  open,
  dict,
  look,
  canUndo,
  onChange,
  onUndo,
  onReset,
  onClose,
}: MyLookDrawerProps) {
  if (!open) return null;

  const t = dict.myLook;

  const getThemeLabel = (id: ThemeId) => {
    const match = THEME_OPTIONS.find((item) => item.id === id);
    if (!match) return id;
    const key = match.nameKey.split('.')[1] as keyof TranslationDict['themes'];
    return dict.themes[key];
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="my-look-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel" id="my-look-drawer">
        <div className="drawer-header">
          <div>
            <h2 id="my-look-title" style={{ margin: 0, fontSize: '1.25em' }}>
              {t.title}
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.88em' }}>
              {t.subtitle}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-compact"
            onClick={onClose}
            aria-label={t.done}
            data-scan-item="true"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body">
          {/* Live Preview */}
          <div className="card-subtle" aria-live="polite">
            <div
              className="muted"
              style={{
                fontSize: '0.78em',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                marginBottom: 8,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Eye size={14} aria-hidden="true" />
              <span>{t.livePreview}</span>
            </div>
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>{t.previewText}</p>
            <button type="button" className="btn btn-primary" tabIndex={-1}>
              <Check size={18} aria-hidden="true" />
              <span>{t.previewBtn}</span>
            </button>
          </div>

          {/* Colour Themes */}
          <section className="stack-sm">
            <div className="section-title">{t.themeLabel}</div>
            <div className="swatch-grid">
              {THEME_OPTIONS.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className="swatch-btn"
                  aria-pressed={look.theme === theme.id}
                  onClick={() => onChange({ theme: theme.id })}
                  data-scan-item="true"
                >
                  <span className="swatch-dots" aria-hidden="true">
                    {theme.swatches.map((color, i) => (
                      <span
                        key={i}
                        className="swatch-dot"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                  <span>{getThemeLabel(theme.id)}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Font Family */}
          <section className="stack-sm">
            <div className="section-title">{t.fontLabel}</div>
            <div className="row-wrap">
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-compact ${look.fontFamily === opt.id ? 'btn-primary' : ''}`}
                  aria-pressed={look.fontFamily === opt.id}
                  style={{ fontFamily: opt.previewFont }}
                  onClick={() => onChange({ fontFamily: opt.id })}
                  data-scan-item="true"
                >
                  {t[opt.key]}
                </button>
              ))}
            </div>
          </section>

          {/* Text & Spacing Sliders */}
          <section className="stack-sm">
            <div className="range-row">
              <div className="range-header">
                <label htmlFor="look-text-scale">{t.textSize}</label>
                <span>{Math.round(look.textScale * 100)}%</span>
              </div>
              <input
                id="look-text-scale"
                type="range"
                min={0.9}
                max={1.6}
                step={0.05}
                value={look.textScale}
                onChange={(e) => onChange({ textScale: Number(e.target.value) })}
              />
            </div>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="look-item-size">{t.itemSize}</label>
                <span>{Math.round(look.itemSize * 100)}%</span>
              </div>
              <input
                id="look-item-size"
                type="range"
                min={0.85}
                max={1.35}
                step={0.05}
                value={look.itemSize}
                onChange={(e) => onChange({ itemSize: Number(e.target.value) })}
              />
            </div>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="look-letter-spacing">{t.letterSpacing}</label>
                <span>{look.letterSpacing.toFixed(2)}em</span>
              </div>
              <input
                id="look-letter-spacing"
                type="range"
                min={0}
                max={0.14}
                step={0.01}
                value={look.letterSpacing}
                onChange={(e) => onChange({ letterSpacing: Number(e.target.value) })}
              />
            </div>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="look-word-spacing">{t.wordSpacing}</label>
                <span>{look.wordSpacing.toFixed(2)}em</span>
              </div>
              <input
                id="look-word-spacing"
                type="range"
                min={0}
                max={0.32}
                step={0.02}
                value={look.wordSpacing}
                onChange={(e) => onChange({ wordSpacing: Number(e.target.value) })}
              />
            </div>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="look-line-height">{t.lineHeight}</label>
                <span>{look.lineHeight.toFixed(2)}</span>
              </div>
              <input
                id="look-line-height"
                type="range"
                min={1.3}
                max={2.1}
                step={0.05}
                value={look.lineHeight}
                onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
              />
            </div>
          </section>

          {/* Sound & Speech Speed */}
          <section className="stack-sm">
            <div className="section-title">{t.soundLabel}</div>
            <button
              type="button"
              className="toggle-row"
              aria-pressed={look.soundOn}
              onClick={() => onChange({ soundOn: !look.soundOn })}
              data-scan-item="true"
            >
              <span className="row-wrap">
                {look.soundOn ? (
                  <Volume2 size={20} aria-hidden="true" />
                ) : (
                  <VolumeX size={20} aria-hidden="true" />
                )}
                <span>{look.soundOn ? t.soundOn : t.soundOff}</span>
              </span>
              <span className="toggle-pill" aria-hidden="true" />
            </button>

            <div className="range-row">
              <div className="range-header">
                <label htmlFor="look-speech-speed">{t.speechSpeed}</label>
                <span>{look.speechRate.toFixed(2)}×</span>
              </div>
              <input
                id="look-speech-speed"
                type="range"
                min={0.6}
                max={1.25}
                step={0.05}
                value={look.speechRate}
                onChange={(e) => onChange({ speechRate: Number(e.target.value) })}
              />
            </div>
          </section>

          {/* Motion */}
          <section className="stack-sm">
            <div className="section-title">{t.motionLabel}</div>
            <div className="row-wrap">
              {MOTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-compact ${look.motionMode === opt.id ? 'btn-primary' : ''}`}
                  aria-pressed={look.motionMode === opt.id}
                  onClick={() => onChange({ motionMode: opt.id })}
                  data-scan-item="true"
                >
                  {t[opt.key]}
                </button>
              ))}
            </div>
          </section>

          {/* Focus Mode */}
          <section className="stack-sm">
            <button
              type="button"
              className="toggle-row"
              aria-pressed={look.focusMode}
              onClick={() => onChange({ focusMode: !look.focusMode })}
              data-scan-item="true"
            >
              <div>
                <div>{t.focusMode}</div>
                <div className="muted" style={{ fontSize: '0.82em', fontWeight: 400 }}>
                  {t.focusModeDesc}
                </div>
              </div>
              <span className="toggle-pill" aria-hidden="true" />
            </button>

            <button
              type="button"
              className="toggle-row"
              aria-pressed={look.captions}
              onClick={() => onChange({ captions: !look.captions })}
              data-scan-item="true"
            >
              <div>
                <div>{t.captionsLabel}</div>
                <div className="muted" style={{ fontSize: '0.82em', fontWeight: 400 }}>
                  {t.captionsDesc}
                </div>
              </div>
              <span className="toggle-pill" aria-hidden="true" />
            </button>
          </section>

          {/* Input method locked notice */}
          <div className="card-subtle row-wrap" style={{ fontSize: '0.88em' }}>
            <Lock size={16} aria-hidden="true" />
            <span>{t.inputLockedNote}</span>
          </div>
        </div>

        <div className="drawer-footer">
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-compact"
              onClick={onUndo}
              disabled={!canUndo}
              data-scan-item="true"
            >
              <Undo2 size={16} aria-hidden="true" />
              <span>{t.undo}</span>
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={onReset}
              data-scan-item="true"
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span>{t.reset}</span>
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-compact"
            onClick={onClose}
            data-scan-item="true"
          >
            <Check size={16} aria-hidden="true" />
            <span>{t.done}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
