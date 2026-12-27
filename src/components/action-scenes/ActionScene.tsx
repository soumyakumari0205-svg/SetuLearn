import type { ActionSceneType } from '../../db/schema';
import { useBlobUrl } from '../ui/BlobImage';

interface ActionSceneProps {
  actionType: ActionSceneType;
  activated: boolean; // true when child's word triggered the action!
  photoBlob?: Blob;
  label: string;
  size?: number;
}

/**
 * Calm, high-clarity visual scenes where a spoken word (or touch) causes a visible action:
 * - water: glass fills up with water
 * - food: warm meal appears on the plate with soft steam
 * - bus: school bus rolls forward and opens its door
 * - help: friendly waving hand lights up with a warm chime ring
 * - toilet: clean washroom door opens gently
 * - more: basket fills with extra stars/fruit
 * - stop: calm pause hand settles with a soft ring
 * - custom: real photo or warm icon frame
 */
export function ActionScene({
  actionType,
  activated,
  photoBlob,
  label,
  size = 200,
}: ActionSceneProps) {
  const photoUrl = useBlobUrl(photoBlob);

  // If the teacher uploaded a real photo of the child's object, pair it cleanly with an action halo!
  if (photoUrl) {
    return (
      <div
        className={`action-scene-photo${activated ? ' is-active' : ''}`}
        style={{ width: size, height: size }}
        aria-label={label}
      >
        <img src={photoUrl} alt={label} />
        {activated && <span className="action-photo-badge" aria-hidden="true">✓</span>}
      </div>
    );
  }

  return (
    <div
      className={`action-scene-frame${activated ? ' is-active' : ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg
        viewBox="0 0 200 200"
        width="100%"
        height="100%"
        aria-hidden="true"
        className="action-svg"
      >
        {actionType === 'water' && (
          <g>
            {/* Soft tabletop */}
            <rect x="24" y="162" width="152" height="12" rx="6" fill="#C9B8A3" />
            {/* Glass clip path */}
            <defs>
              <clipPath id="glass-clip">
                <path d="M58 46 L142 46 L132 162 L68 162 Z" />
              </clipPath>
            </defs>
            {/* Glass interior */}
            <path d="M58 46 L142 46 L132 162 L68 162 Z" fill="#EAF5FC" />
            {/* Animated water level */}
            <g clipPath="url(#glass-clip)">
              <rect
                x="50"
                y={activated ? 72 : 148}
                width="100"
                height="100"
                fill="#2E8BC0"
                style={{
                  transition: 'y var(--scene-duration, 650ms) cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              <ellipse
                cx="100"
                cy={activated ? 72 : 148}
                rx="44"
                ry="7"
                fill="#63B8E8"
                style={{
                  transition: 'cy var(--scene-duration, 650ms) cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              {activated && (
                <>
                  <circle cx="84" cy="118" r="5" fill="#BFE8FF" opacity="0.85" />
                  <circle cx="112" cy="96" r="4" fill="#BFE8FF" opacity="0.8" />
                  <circle cx="96" cy="134" r="3.5" fill="#BFE8FF" opacity="0.7" />
                </>
              )}
            </g>
            {/* Glass outline & shine */}
            <path
              d="M58 46 L142 46 L132 162 L68 162 Z"
              fill="none"
              stroke="#245D7A"
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <line x1="72" y1="62" x2="78" y2="146" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
            {/* Falling droplet when activated */}
            {activated && (
              <path
                d="M100 18 C100 18 112 34 112 42 C112 49 106.5 54 100 54 C93.5 54 88 49 88 42 C88 34 100 18 100 18 Z"
                fill="#2E8BC0"
              />
            )}
          </g>
        )}

        {actionType === 'food' && (
          <g>
            {/* Warm steel plate */}
            <ellipse cx="100" cy="134" rx="76" ry="34" fill="#D5DEE3" stroke="#5A6C76" strokeWidth="5" />
            <ellipse cx="100" cy="132" rx="58" ry="24" fill="#F2F6F8" stroke="#8FA0AA" strokeWidth="2.5" />
            {/* Food appears when activated */}
            <g
              style={{
                opacity: activated ? 1 : 0.28,
                transform: activated ? 'translateY(0px)' : 'translateY(10px)',
                transition: 'opacity var(--scene-duration, 450ms) ease, transform var(--scene-duration, 450ms) ease',
              }}
            >
              {/* Rice mound */}
              <ellipse cx="90" cy="126" rx="28" ry="16" fill="#FFFDF5" stroke="#D9CFA8" strokeWidth="2.5" />
              {/* Warm dal bowl */}
              <circle cx="128" cy="122" r="18" fill="#E69A28" stroke="#9D6210" strokeWidth="3" />
              <circle cx="128" cy="122" r="12" fill="#F4B942" />
              {/* Roti / dosa */}
              <ellipse cx="70" cy="116" rx="18" ry="11" fill="#D9A05B" stroke="#8C5D23" strokeWidth="2.5" />
            </g>
            {/* Gentle steam lines when served */}
            {activated && (
              <g stroke="#E69A28" strokeWidth="4.5" strokeLinecap="round" fill="none">
                <path d="M80 90 C76 78 86 72 82 58" />
                <path d="M104 86 C100 72 110 66 106 50" />
                <path d="M128 88 C124 76 134 70 130 56" />
              </g>
            )}
          </g>
        )}

        {actionType === 'bus' && (
          <g>
            {/* Road */}
            <rect x="14" y="150" width="172" height="14" rx="7" fill="#5E6E73" />
            <g
              style={{
                transform: activated ? 'translateX(0px)' : 'translateX(-18px)',
                transition: 'transform var(--scene-duration, 650ms) cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Bus body */}
              <rect x="30" y="64" width="140" height="76" rx="16" fill="#F2B830" stroke="#7A5606" strokeWidth="5" />
              {/* Windows */}
              <rect x="44" y="78" width="28" height="24" rx="5" fill="#DCEEF8" stroke="#5A7A8C" strokeWidth="3" />
              <rect x="80" y="78" width="28" height="24" rx="5" fill="#DCEEF8" stroke="#5A7A8C" strokeWidth="3" />
              {/* Door opens subtly when activated */}
              <rect
                x="118"
                y="78"
                width="36"
                height="58"
                rx="5"
                fill={activated ? '#FFF5D6' : '#E0A119'}
                stroke="#7A5606"
                strokeWidth="3.5"
              />
              {/* Headlight */}
              <circle cx="166" cy="124" r="7" fill={activated ? '#FFF59D' : '#E6E6E6'} stroke="#7A5606" strokeWidth="2.5" />
              {/* Wheels */}
              <circle cx="64" cy="144" r="16" fill="#2B383B" />
              <circle cx="64" cy="144" r="7" fill="#CBD6D9" />
              <circle cx="136" cy="144" r="16" fill="#2B383B" />
              <circle cx="136" cy="144" r="7" fill="#CBD6D9" />
            </g>
          </g>
        )}

        {actionType === 'help' && (
          <g>
            {/* Warm glow ring when activated */}
            <circle
              cx="100"
              cy="104"
              r={activated ? 72 : 58}
              fill={activated ? '#E0F0EE' : '#F2ECE2'}
              stroke={activated ? '#226664' : '#B6A896'}
              strokeWidth={activated ? 6 : 3}
              style={{
                transition: 'all var(--scene-duration, 400ms) ease',
              }}
            />
            {/* Friendly raised helping hand */}
            <g
              transform={activated ? 'rotate(-8 100 116)' : 'rotate(0 100 116)'}
              style={{ transition: 'transform var(--scene-duration, 400ms) ease' }}
            >
              <rect x="78" y="96" width="44" height="44" rx="16" fill="#F4C7A1" stroke="#7A4C2A" strokeWidth="4" />
              <rect x="76" y="54" width="12" height="48" rx="6" fill="#F4C7A1" stroke="#7A4C2A" strokeWidth="4" />
              <rect x="91" y="46" width="12" height="54" rx="6" fill="#F4C7A1" stroke="#7A4C2A" strokeWidth="4" />
              <rect x="106" y="52" width="12" height="48" rx="6" fill="#F4C7A1" stroke="#7A4C2A" strokeWidth="4" />
              <rect x="119" y="66" width="11" height="40" rx="5.5" fill="#F4C7A1" stroke="#7A4C2A" strokeWidth="4" />
              <rect x="62" y="96" width="22" height="12" rx="6" transform="rotate(-24 62 96)" fill="#F4C7A1" stroke="#7A4C2A" strokeWidth="4" />
            </g>
            {activated && (
              <g stroke="#226664" strokeWidth="5" strokeLinecap="round">
                <line x1="42" y1="54" x2="54" y2="62" />
                <line x1="158" y1="54" x2="146" y2="62" />
                <line x1="100" y1="24" x2="100" y2="36" />
              </g>
            )}
          </g>
        )}

        {actionType === 'toilet' && (
          <g>
            {/* Door frame */}
            <rect x="52" y="34" width="96" height="134" rx="12" fill="#E8F1F2" stroke="#226664" strokeWidth="6" />
            {/* Door panel */}
            <rect
              x="60"
              y="42"
              width={activated ? 54 : 80}
              height="120"
              rx="6"
              fill={activated ? '#4BA39B' : '#2E7D78'}
              stroke="#194B48"
              strokeWidth="4"
              style={{
                transition: 'width var(--scene-duration, 500ms) ease, fill var(--scene-duration, 400ms) ease',
              }}
            />
            {/* Sign circle */}
            <circle cx={activated ? 87 : 100} cy="78" r="10" fill="#FFFFFF" />
            <rect x={activated ? 80 : 93} y="92" width="14" height="24" rx="6" fill="#FFFFFF" />
            {/* Knob */}
            <circle cx={activated ? 104 : 126} cy="108" r="6" fill="#F2B830" stroke="#7A5606" strokeWidth="2.5" />
            {/* Soft indicator light when activated */}
            {activated && (
              <circle cx="100" cy="20" r="9" fill="#3CA374" stroke="#1D4A3A" strokeWidth="2.5" />
            )}
          </g>
        )}

        {actionType === 'more' && (
          <g>
            {/* Basket */}
            <path d="M40 112 L160 112 L144 166 L56 166 Z" fill="#C98D4B" stroke="#73491E" strokeWidth="5" strokeLinejoin="round" />
            <line x1="60" y1="130" x2="140" y2="130" stroke="#8C5926" strokeWidth="4" />
            <line x1="66" y1="148" x2="134" y2="148" stroke="#8C5926" strokeWidth="4" />
            {/* Existing fruits */}
            <circle cx="78" cy="104" r="18" fill="#E05A47" stroke="#8C261A" strokeWidth="3.5" />
            <circle cx="118" cy="104" r="18" fill="#F2B830" stroke="#8A6108" strokeWidth="3.5" />
            {/* Extra item appears when activated */}
            <g
              style={{
                opacity: activated ? 1 : 0,
                transform: activated ? 'translateY(0px)' : 'translateY(-18px)',
                transition: 'opacity var(--scene-duration, 450ms) ease, transform var(--scene-duration, 450ms) ease',
              }}
            >
              <circle cx="98" cy="72" r="20" fill="#52A368" stroke="#225732" strokeWidth="3.5" />
              <path d="M98 52 L106 40" stroke="#225732" strokeWidth="4" strokeLinecap="round" />
            </g>
          </g>
        )}

        {actionType === 'stop' && (
          <g>
            <polygon
              points="70,32 130,32 168,70 168,130 130,168 70,168 32,130 32,70"
              fill={activated ? '#E05A47' : '#F4D5D0'}
              stroke="#8C261A"
              strokeWidth="6"
              style={{ transition: 'fill var(--scene-duration, 350ms) ease' }}
            />
            <rect x="76" y="76" width="16" height="48" rx="6" fill={activated ? '#FFFFFF' : '#8C261A'} />
            <rect x="108" y="76" width="16" height="48" rx="6" fill={activated ? '#FFFFFF' : '#8C261A'} />
          </g>
        )}

        {actionType === 'custom' && (
          <g>
            <circle
              cx="100"
              cy="100"
              r="70"
              fill={activated ? '#DFEFE7' : '#F2ECE2'}
              stroke={activated ? '#226664' : '#B6A896'}
              strokeWidth="6"
            />
            <path
              d="M100 50 L114 82 L148 86 L122 108 L130 142 L100 124 L70 142 L78 108 L52 86 L86 82 Z"
              fill={activated ? '#EBA93D' : '#D9CFC1'}
              stroke={activated ? '#7A5606' : '#8C8174'}
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
