export function LeafHeaderAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`h-4 w-4 text-[#1E462F] shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M19.5 4.5C12.5 4.5 6.5 8.5 5.5 16.5C13.5 15.5 19.5 10.5 19.5 4.5Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 19.5C6.5 15.5 10.5 11.5 15.5 8.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BotanicalCornerSpray({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 110 90"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <path
        d="M8 84C24 62 42 44 74 26"
        stroke="#2B563B"
        strokeWidth="1.3"
        strokeOpacity="0.35"
        strokeLinecap="round"
      />
      <path
        d="M28 60C22 46 28 34 40 30C42 42 36 54 28 60Z"
        fill="#396D4B"
        fillOpacity="0.22"
      />
      <path
        d="M44 46C42 32 50 20 62 18C62 30 55 41 44 46Z"
        fill="#1E462F"
        fillOpacity="0.26"
      />
      <path
        d="M36 65C49 58 63 60 72 68C59 73 46 72 36 65Z"
        fill="#6D8F74"
        fillOpacity="0.24"
      />
      <path
        d="M54 50C66 44 79 44 88 52C76 58 63 56 54 50Z"
        fill="#396D4B"
        fillOpacity="0.18"
      />
    </svg>
  );
}
