export default function GhostLogo({ className = "w-9 h-9" }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#FFE600" stroke="#18181B" strokeWidth="3.5" />
      <path
        d="M32 12C21.5 12 14 19.8 14 30.5V50L20 45.5L26 50L32 45.5L38 50L44 45.5L50 50V30.5C50 19.8 42.5 12 32 12Z"
        fill="#FFFDF7"
        stroke="#18181B"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="26" cy="29" r="3.2" fill="#18181B" />
      <circle cx="38" cy="29" r="3.2" fill="#18181B" />
      <path
        d="M27 36.5C29 38.5 35 38.5 37 36.5"
        stroke="#FF6B9D"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
