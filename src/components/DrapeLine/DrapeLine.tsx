interface DrapeLineProps {
  className?: string;
}

export function DrapeLine({ className }: DrapeLineProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 28"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6 16C44 6 78 24 120 14C162 4 196 22 234 12"
        stroke="var(--color-wine)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M18 21C54 12 86 26 126 18C166 10 198 24 226 17"
        stroke="var(--color-brass)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M72 8C94 13 114 9 138 11"
        stroke="var(--color-brass)"
        strokeWidth="0.9"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}
