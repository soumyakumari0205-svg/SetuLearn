import { Home, Leaf, SlidersHorizontal, Volume2 } from 'lucide-react';
import { BrandLogo } from '../ui/Avatars';
import type { TranslationDict } from '../../i18n/en';

interface TopBarProps {
  dict: TranslationDict;
  showHome: boolean;
  onHome: () => void;
  onCalm: () => void;
  onListen: () => void;
  onOpenMyLook: () => void;
  extraRight?: React.ReactNode;
  speechBadge?: string | null;
}

export function TopBar({
  dict,
  showHome,
  onHome,
  onCalm,
  onListen,
  onOpenMyLook,
  extraRight,
  speechBadge,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button
          type="button"
          className="topbar-brand"
          onClick={onHome}
          data-scan-item="true"
          aria-label={dict.appName}
        >
          <BrandLogo size={32} />
          <span>{dict.appName}</span>
        </button>

        <nav className="topbar-actions" aria-label="Primary">
          {showHome && (
            <button
              type="button"
              className="btn btn-compact"
              onClick={onHome}
              data-scan-item="true"
            >
              <Home size={18} aria-hidden="true" />
              <span>{dict.nav.home}</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-compact btn-calm"
            onClick={onCalm}
            data-scan-item="true"
          >
            <Leaf size={18} aria-hidden="true" />
            <span>{dict.nav.calm}</span>
          </button>

          <button
            type="button"
            className="btn btn-compact"
            onClick={onListen}
            data-scan-item="true"
          >
            <Volume2 size={18} aria-hidden="true" />
            <span>{dict.nav.listen}</span>
          </button>

          <button
            type="button"
            className="btn btn-compact btn-accent"
            onClick={onOpenMyLook}
            data-scan-item="true"
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
            <span>{dict.nav.myLook}</span>
          </button>

          {extraRight}
        </nav>
      </div>

      {speechBadge && (
        <div
          role="status"
          aria-live="polite"
          style={{
            maxWidth: 1120,
            margin: '8px auto 0',
            fontSize: '0.85em',
            color: 'var(--ink-muted)',
            textAlign: 'right',
          }}
        >
          {speechBadge}
        </div>
      )}
    </header>
  );
}
