export function VesperMark({ size = 21 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="wg-brand-mark"
      aria-hidden="true"
    >
      {/* Subtle outer optical calibration circle */}
      <circle
        cx="12"
        cy="12"
        r="10.8"
        stroke="currentColor"
        strokeOpacity="0.14"
        strokeWidth="0.6"
        strokeDasharray="1.2 2.4"
      />
      {/* Tilted orbital plane (back dashed arc + core orb + front luminous arc) */}
      <g className="wg-brand-mark__orbit" transform="rotate(-24 12 12)">
        <path
          d="M 1.6 12 A 10.4 3.05 0 0 1 22.4 12"
          stroke="currentColor"
          strokeOpacity="0.26"
          strokeWidth="0.85"
          strokeDasharray="1.1 1.6"
          strokeLinecap="round"
        />
        {/* Matte obsidian / rag core disc with hairline rim */}
        <circle
          cx="12"
          cy="12"
          r="5.9"
          fill="var(--bg)"
          stroke="currentColor"
          strokeOpacity="0.34"
          strokeWidth="0.9"
        />
        {/* Upper-left illuminated lunar crescent */}
        <path
          d="M 12 6.1 A 5.9 5.9 0 1 0 12 17.9 A 3.45 5.9 0 1 1 12 6.1 Z"
          fill="currentColor"
          fillOpacity="0.94"
        />
        {/* Crisp front orbital arc passing across the dark hemisphere */}
        <path
          d="M 1.6 12 A 10.4 3.05 0 0 0 22.4 12"
          stroke="currentColor"
          strokeOpacity="0.86"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
      </g>
      {/* Vesper evening star flare at the ascending orbital node */}
      <path
        className="wg-brand-mark__star"
        d="M 21.5 5.55 Q 21.5 7.77 23.72 7.77 Q 21.5 7.77 21.5 9.99 Q 21.5 7.77 19.28 7.77 Q 21.5 7.77 21.5 5.55 Z"
        fill="currentColor"
      />
      <circle cx="21.5" cy="7.77" r="0.85" fill="currentColor" />
    </svg>
  );
}
