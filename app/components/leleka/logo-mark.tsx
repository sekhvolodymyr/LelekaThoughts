/** A compact stork: an upward wing, long beak and two slender legs. */
export function LogoMark() {
  return (
    <svg
      className="leleka-mark"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="64" height="64" rx="18" fill="currentColor" />
      <path
        d="M14 39C24 36 31 29 34 23V17C34 12 42 10 45 15L55 20H43V24C43 35 34 43 22 43H14L8 46L14 39Z"
        fill="#fffaf5"
      />
      <path
        d="M19 38C25 37 30 34 34 30C31 39 25 42 18 42L19 38Z"
        fill="currentColor"
      />
      <path
        d="M26 43V52M33 41V52M23 52H29M30 52H36"
        stroke="#fffaf5"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="40" cy="16.5" r="1.25" fill="currentColor" />
    </svg>
  );
}
