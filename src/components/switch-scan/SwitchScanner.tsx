import { useEffect, useState } from 'react';
import { Pause, Play, Radio } from 'lucide-react';
import type { TranslationDict } from '../../i18n/en';

interface SwitchScannerProps {
  enabled: boolean;
  speedMs: number;
  containerSelector: string;
  drawerOpen?: boolean;
  labels: TranslationDict['scan'];
}

export function SwitchScanner({
  enabled,
  speedMs,
  containerSelector,
  drawerOpen = false,
  labels,
}: SwitchScannerProps) {
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!enabled) {
      document
        .querySelectorAll('[data-scan-active="true"]')
        .forEach((el) => el.removeAttribute('data-scan-active'));
      return;
    }

    const getItems = (): HTMLElement[] => {
      const root =
        document.querySelector(containerSelector) ?? document.body;
      return Array.from(
        root.querySelectorAll<HTMLElement>('[data-scan-item="true"]:not([disabled])'),
      ).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
    };

    const applyHighlight = (idx: number) => {
      document
        .querySelectorAll('[data-scan-active="true"]')
        .forEach((el) => el.removeAttribute('data-scan-active'));
      const items = getItems();
      if (!items.length) return;
      const safe = idx % items.length;
      const target = items[safe];
      target.setAttribute('data-scan-active', 'true');
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    applyHighlight(activeIndex);

    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        const items = getItems();
        if (!items.length) return;
        e.preventDefault();
        const safe = activeIndex % items.length;
        items[safe]?.click();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    if (paused) {
      return () => {
        window.removeEventListener('keydown', onKeyDown);
      };
    }

    const clamped = Math.max(700, Math.min(4000, speedMs));
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const items = getItems();
        if (!items.length) return 0;
        return (prev + 1) % items.length;
      });
    }, clamped);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKeyDown);
      document
        .querySelectorAll('[data-scan-active="true"]')
        .forEach((el) => el.removeAttribute('data-scan-active'));
    };
  }, [enabled, speedMs, paused, activeIndex, containerSelector]);

  if (!enabled) return null;

  return (
    <div
      className={`scan-banner${drawerOpen ? ' drawer-open' : ''}`}
      role="status"
      aria-live="polite"
    >
      <Radio size={18} aria-hidden="true" />
      <span>
        {paused ? labels.paused : labels.active} · {labels.hint}
      </span>
      <button
        type="button"
        className="btn btn-compact"
        onClick={() => setPaused((p) => !p)}
      >
        {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        <span>{paused ? labels.resume : labels.pause}</span>
      </button>
    </div>
  );
}
