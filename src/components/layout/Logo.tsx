/** LabLens mark: a lens with a pulse line. Solid colours from theme tokens. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden focusable="false">
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <circle cx="14.5" cy="14.5" r="7.5" fill="none" stroke="var(--accent-fg)" strokeWidth="2.4" />
      <path
        d="M9.5 15h2.6l1.4-3 2.2 5.6 1.4-2.6h2"
        fill="none"
        stroke="var(--accent-fg)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m20.2 20.2 4.6 4.6"
        stroke="var(--accent-fg)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight text-fg">
        Lab<span className="text-accent">Lens</span>
      </span>
    </span>
  );
}
