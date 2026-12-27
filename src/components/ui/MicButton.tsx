import { Mic, Square } from 'lucide-react';

interface MicButtonProps {
  recording: boolean;
  disabled?: boolean;
  level: number; // 0..1 live volume
  startLabel: string;
  stopLabel: string;
  onToggle: () => void;
  size?: 'large' | 'compact';
}

export function MicButton({
  recording,
  disabled = false,
  level,
  startLabel,
  stopLabel,
  onToggle,
  size = 'large',
}: MicButtonProps) {
  const barHeights = [0.45, 0.75, 1.0, 0.8, 0.5];

  return (
    <button
      type="button"
      className={`btn mic-btn ${recording ? 'is-recording' : 'btn-primary'} ${
        size === 'compact' ? 'btn-compact' : 'mic-btn-large'
      }`}
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={recording}
      data-scan-item="true"
    >
      {recording ? <Square size={size === 'compact' ? 16 : 24} aria-hidden="true" /> : <Mic size={size === 'compact' ? 18 : 26} aria-hidden="true" />}
      <span>{recording ? stopLabel : startLabel}</span>
      {recording && (
        <span className="mic-meter" aria-hidden="true">
          {barHeights.map((mult, idx) => (
            <span
              key={idx}
              className="mic-meter-bar"
              style={{
                height: `${Math.max(22, Math.min(100, Math.round(level * 100 * mult)))}%`,
              }}
            />
          ))}
        </span>
      )}
    </button>
  );
}
