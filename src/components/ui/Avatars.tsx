import type { AvatarId } from '../../db/schema';

export const AVATAR_OPTIONS: { id: AvatarId; label: string }[] = [
  { id: 'sunny', label: 'Sun' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'star', label: 'Star' },
  { id: 'kite', label: 'Kite' },
  { id: 'boat', label: 'Boat' },
  { id: 'bird', label: 'Bird' },
];

export function AvatarArt({ id, size = 56 }: { id: AvatarId; size?: number }) {
  switch (id) {
    case 'sunny':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="18" fill="#FDF0C9" />
          <circle cx="32" cy="32" r="14" fill="#F2B138" />
          <g stroke="#E3971E" strokeWidth="4" strokeLinecap="round">
            <line x1="32" y1="10" x2="32" y2="14" />
            <line x1="32" y1="50" x2="32" y2="54" />
            <line x1="10" y1="32" x2="14" y2="32" />
            <line x1="50" y1="32" x2="54" y2="32" />
            <line x1="17" y1="17" x2="20" y2="20" />
            <line x1="44" y1="44" x2="47" y2="47" />
            <line x1="47" y1="17" x2="44" y2="20" />
            <line x1="20" y1="44" x2="17" y2="47" />
          </g>
        </svg>
      );
    case 'leaf':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="18" fill="#DCEFE4" />
          <path
            d="M18 46 C18 24, 34 14, 48 16 C48 34, 38 48, 18 46 Z"
            fill="#2E8563"
          />
          <path
            d="M20 44 L42 22"
            stroke="#DCEFE4"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'star':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="18" fill="#E3EAF7" />
          <path
            d="M32 13 L37.6 24.4 L50 26.2 L41 35 L43.2 47.4 L32 41.5 L20.8 47.4 L23 35 L14 26.2 L26.4 24.4 Z"
            fill="#3B6FB6"
          />
        </svg>
      );
    case 'kite':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="18" fill="#FCE6E0" />
          <polygon points="32,12 48,29 32,46 16,29" fill="#D95E4A" />
          <line x1="32" y1="12" x2="32" y2="46" stroke="#FCE6E0" strokeWidth="2.5" />
          <line x1="16" y1="29" x2="48" y2="29" stroke="#FCE6E0" strokeWidth="2.5" />
          <path
            d="M32 46 Q27 51 33 55"
            fill="none"
            stroke="#9C3F30"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'boat':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="18" fill="#DFF0F4" />
          <polygon points="32,13 46,35 32,35" fill="#2A7B88" />
          <polygon points="29,19 29,35 18,35" fill="#5FAAB5" />
          <path d="M14 39 H50 L44 49 H20 Z" fill="#C47B38" />
        </svg>
      );
    case 'bird':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect width="64" height="64" rx="18" fill="#EFE7F7" />
          <circle cx="34" cy="30" r="14" fill="#6F56A3" />
          <polygon points="46,27 54,30 46,34" fill="#EBA93D" />
          <circle cx="39" cy="27" r="2.2" fill="#FFFFFF" />
          <path d="M22 33 L12 40 L25 41 Z" fill="#553E85" />
          <path d="M28 33 C25 25, 34 25, 36 33 Z" fill="#9A84CC" />
        </svg>
      );
  }
}

export function BrandLogo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#226664" />
      <circle cx="32" cy="23" r="7" fill="#F2B84B" />
      <path
        d="M11 41 C20 28, 44 28, 53 41"
        fill="none"
        stroke="#FAF6F0"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M13 46 H51"
        fill="none"
        stroke="#A7D7C5"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
