/** A marca: um círculo rachado ao meio. */
export function Logo({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="14" fill="#0b7a55" />
      <path d="M22 6.5a14.5 14.5 0 0 0 0 29z" fill="#ffffff" />
      <path d="M26 12.5a14.5 14.5 0 0 1 0 29z" fill="#9df0cb" />
    </svg>
  );
}
