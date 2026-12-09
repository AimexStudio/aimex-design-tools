/** Small line drawing of an open book with a turning page, for empty states. */
export function BookArt() {
  return (
    <svg
      viewBox="0 0 120 80"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M60 18c-10-6-26-8-44-6v52c18-2 34 0 44 6 10-6 26-8 44-6V12c-18-2-34 0-44 6z" />
      <path d="M60 18v52" />
      <path d="M60 18c8-9 22-13 36-12l-4 50c-14-1-25 3-32 14" fill="var(--surface)" />
      <path d="M24 26h22M24 34h22M24 42h16M70 30l16-1M69 38l14-1" opacity=".5" />
    </svg>
  );
}
