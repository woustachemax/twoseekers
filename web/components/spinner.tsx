export function Spinner({ size = 16, label = "Loading", className = "" }: { size?: 16 | 20; label?: string; className?: string }) {
  return (
    <span role="status" className={`inline-flex shrink-0 items-center ${className}`}>
      <svg className="spinner" width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden>
        <circle cx="10" cy="10" r="8.25" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
        <path d="M10 1.75a8.25 8.25 0 0 1 8.25 8.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
