import { useRef, useState } from 'react';
import { Lock } from 'lucide-react';

interface HoldButtonProps {
  label: string;
  holdMs?: number;
  onComplete: () => void;
  className?: string;
}

export function HoldButton({
  label,
  holdMs = 1800,
  onComplete,
  className = '',
}: HoldButtonProps) {
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const cancel = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setProgress(0);
  };

  const start = () => {
    cancel();
    startRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / holdMs);
      setProgress(pct);
      if (pct >= 1) {
        cancel();
        onComplete();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      className={`btn btn-compact hold-btn focus-hide ${className}`}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if (e.code === 'Space' || e.code === 'Enter') {
          if (!e.repeat) start();
        }
      }}
      onKeyUp={cancel}
      aria-label={`${label} (hold for 2 seconds)`}
      title="Press and hold for 2 seconds"
    >
      <span
        className="hold-progress"
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden="true"
      />
      <Lock size={16} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
