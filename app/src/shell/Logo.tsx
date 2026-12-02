/** Marca de Overá: un contacto NA estilizado dentro de un cuadrado. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-acento" />
      <path d="M16 5v8M16 21v6M21.5 12.5 16 21" fill="none" className="stroke-primary-foreground" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="13" r="1.8" className="fill-primary-foreground" />
    </svg>
  )
}
