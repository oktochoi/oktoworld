export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="9.5" fill="#2946E8" />
      <ellipse
        cx="16"
        cy="16"
        rx="14.5"
        ry="5"
        transform="rotate(-28 16 16)"
        fill="none"
        stroke="#151723"
        strokeWidth="2.2"
      />
      <circle
        cx="28"
        cy="8.2"
        r="3.4"
        fill="#D9FF72"
        stroke="#151723"
        strokeWidth="1.8"
      />
    </svg>
  );
}
