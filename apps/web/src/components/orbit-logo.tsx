export function OrbitLogo() {
  return (
    <span className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground">
      <svg viewBox="0 0 36 36" fill="none" aria-hidden className="size-8">
        <circle cx="18" cy="18" r="12.7" className="fill-primary" />
        <g transform="rotate(-34 18 18)">
          <ellipse cx="18" cy="18" rx="18" ry="6.2" className="stroke-background" strokeWidth="4" />
          <ellipse cx="18" cy="18" rx="18" ry="6.2" className="stroke-primary" strokeWidth="2.4" />
        </g>
        <circle cx="29" cy="5.5" r="3.3" className="fill-primary stroke-background" />
      </svg>
      Orbit
    </span>
  );
}
