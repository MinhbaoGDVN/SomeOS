/** Logo SomeOS: ổ điện cam hai chấu cùng chân nối đất, vẽ bằng SVG. */
export function Logo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={`logo${className ? ' ' + className : ''}`}
      role="img"
      aria-label="SomeOS"
      focusable="false"
    >
      <defs>
        <linearGradient id="someos-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff6b1a" />
          <stop offset="1" stopColor="#ff922b" />
        </linearGradient>
      </defs>
      <rect x="5" y="5" width="38" height="38" rx="11" fill="url(#someos-grad)" />
      <rect x="5.75" y="5.75" width="36.5" height="36.5" rx="10.25" fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="1" />
      <rect x="15" y="12" width="4.5" height="13" rx="2.25" fill="#fff" />
      <rect x="28.5" y="12" width="4.5" height="13" rx="2.25" fill="#fff" />
      <circle cx="24" cy="33.5" r="3.6" fill="none" stroke="#fff" strokeWidth="2.6" />
    </svg>
  );
}
