import { strings } from '../i18n';

/** Inline Petors AS logo for the UI (same artwork as src/brand/logo.ts). */
export function PetorsLogo({ height = 14, className = '' }: { height?: number; className?: string }) {
  return (
    <svg viewBox="0 0 252 66" height={height} width={(height * 252) / 66} className={className} role="img" aria-label={strings().brand.petors}>
      <text x="0" y="54" fontFamily="'Trebuchet MS', Arial, Helvetica, sans-serif" fontSize="58" fontWeight="300" fill="currentColor">
        Pet
      </text>
      <circle cx="104" cy="39" r="15" fill="none" stroke="#47b8ff" strokeWidth="5" />
      <circle cx="104" cy="39" r="5" fill="#47b8ff" />
      <text x="122" y="54" fontFamily="'Trebuchet MS', Arial, Helvetica, sans-serif" fontSize="58" fontWeight="300" fill="currentColor">
        rs as
      </text>
    </svg>
  );
}
