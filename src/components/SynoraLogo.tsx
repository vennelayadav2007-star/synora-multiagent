interface SynoraLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * SYNORA Logo Mark:
 * Minimal connected neural-scientific nodes inside a soft orbital ring.
 */
export function SynoraLogo({ size = 36, animated = false, className = '' }: SynoraLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SYNORA logo"
    >
      <rect width="64" height="64" rx="18" fill="#E8F0FF" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="17.25" stroke="#D2E0FC" strokeWidth="1.5" />

      {/* Outer tilted scientific orbit */}
      <g className={animated ? 'synora-orbit' : undefined}>
        <ellipse
          cx="32"
          cy="32"
          rx="22"
          ry="11"
          transform="rotate(-28 32 32)"
          stroke="#648DE5"
          strokeWidth="1.75"
          strokeOpacity="0.45"
        />
        <circle cx="51" cy="22" r="2.8" fill="#48AFA0" />
      </g>

      {/* Secondary lavender orbit */}
      <g className={animated ? 'synora-orbit-slow' : undefined}>
        <ellipse
          cx="32"
          cy="32"
          rx="20"
          ry="9.5"
          transform="rotate(34 32 32)"
          stroke="#9B89E0"
          strokeWidth="1.6"
          strokeOpacity="0.48"
        />
        <circle cx="15" cy="20" r="2.5" fill="#9B89E0" />
      </g>

      {/* Connected neural brain / discovery constellation */}
      <g className={animated ? 'synora-breathe' : undefined}>
        <path
          d="M23 30L32 21L41 30L37 42H27L23 30Z"
          stroke="#648DE5"
          strokeWidth="2.1"
          strokeLinejoin="round"
          fill="#FFFFFF"
          fillOpacity="0.88"
        />
        <path
          d="M23 30L37 42M41 30L27 42M32 21V33"
          stroke="#648DE5"
          strokeWidth="1.4"
          strokeOpacity="0.55"
        />
        {/* Core nodes */}
        <circle cx="32" cy="21" r="3.4" fill="#648DE5" />
        <circle cx="23" cy="30" r="3" fill="#9B89E0" />
        <circle cx="41" cy="30" r="3" fill="#48AFA0" />
        <circle cx="27" cy="42" r="2.8" fill="#648DE5" />
        <circle cx="37" cy="42" r="2.8" fill="#9B89E0" />
        <circle cx="32" cy="33" r="3.2" fill="#344256" />
      </g>
    </svg>
  );
}
