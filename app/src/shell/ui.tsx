import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from './utils'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { activo?: boolean; etiqueta: string }

/** Botón de ícono compacto con estado activo en color de acento. */
export const BotonIcono = forwardRef<HTMLButtonElement, Props>(function BotonIcono(
  { activo = false, etiqueta, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      aria-pressed={activo}
      className={cn(
        'rr inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-muted-foreground transition-colors duration-[120ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-acento disabled:opacity-40',
        activo && 'bg-acento-suave text-acento hover:bg-acento-suave hover:text-acento',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})

export function Kbd({ children }: { children: string }) {
  return <kbd className="rounded-[6px] border border-border bg-muted px-1 font-mono text-[11.5px] text-muted-foreground">{children}</kbd>
}
