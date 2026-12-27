import { useEffect, useState } from 'react';
import { Leaf, X } from 'lucide-react';
import type { MotionMode } from '../../db/schema';
import type { TranslationDict } from '../../i18n/en';

interface CalmModalProps {
  open: boolean;
  dict: TranslationDict;
  motionMode: MotionMode;
  onClose: () => void;
}

export function CalmModal({ open, dict, motionMode, onClose }: CalmModalProps) {
  const [phase, setPhase] = useState<'in' | 'hold' | 'out'>('in');
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!open) return;
    setSeconds(0);
    setPhase('in');
    const id = window.setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        const cycle = next % 10;
        if (cycle < 4) setPhase('in');
        else if (cycle < 6) setPhase('hold');
        else setPhase('out');
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const isStill = motionMode === 'minimal';
  const scale = isStill ? 1 : phase === 'in' ? 1.18 : phase === 'hold' ? 1.18 : 0.88;
  const label =
    phase === 'in'
      ? dict.calmCorner.breatheIn
      : phase === 'hold'
        ? dict.calmCorner.breatheHold
        : dict.calmCorner.breatheOut;

  return (
    <div
      className="drawer-backdrop"
      style={{ justifyContent: 'center', alignItems: 'center', padding: 18 }}
      role="dialog"
      aria-modal="true"
      aria-label={dict.calmCorner.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="card stack-md"
        style={{
          maxWidth: 460,
          width: '100%',
          textAlign: 'center',
          alignItems: 'center',
          background: 'var(--calm-bg)',
          color: 'var(--calm-ink)',
          borderColor: 'var(--calm-border)',
        }}
      >
        <div className="row-between" style={{ width: '100%' }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Leaf size={22} aria-hidden="true" />
            <span>{dict.calmCorner.title}</span>
          </h2>
          <button
            type="button"
            className="btn btn-compact"
            onClick={onClose}
            aria-label={dict.calmCorner.close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <p style={{ margin: 0, fontWeight: 500 }}>{dict.calmCorner.subtitle}</p>

        <div
          style={{
            width: 170,
            height: 170,
            borderRadius: '50%',
            background: 'var(--surface)',
            border: '4px solid var(--calm-border)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${scale})`,
            transition: isStill ? 'none' : 'transform 2.6s ease-in-out',
            margin: '12px 0',
          }}
          aria-live="polite"
        >
          <strong style={{ fontSize: '1.15em' }}>{label}</strong>
          <span className="muted" style={{ fontSize: '0.85em', marginTop: 4 }}>
            {seconds}s
          </span>
        </div>

        <button type="button" className="btn btn-primary" onClick={onClose}>
          {dict.calmCorner.readyBack}
        </button>
      </div>
    </div>
  );
}
