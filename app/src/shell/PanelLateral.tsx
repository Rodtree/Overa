import { useRef, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { ControlPanel } from './layout'
import { cn } from './utils'

type PropsPanel = {
  lado: 'izq' | 'der'
  panel: ControlPanel
  children: ReactNode
  oculto?: boolean
  /** En el celular el panel se superpone al lienzo. */
  movil?: boolean
  animacion?: string
}

/** Panel lateral con borde redimensionable. Solo se dibuja abierto: la tira de íconos (`Riel`) es aparte y no desaparece. */
export function PanelLateral({ lado, panel, children, oculto = false, movil = false, animacion }: PropsPanel) {
  const arrastre = useRef<{ x: number; ancho: number } | null>(null)

  if (oculto || !panel.abierto) return null

  if (movil) {
    return (
      <aside
        className={cn(
          'absolute top-0 bottom-0 z-30 flex w-[min(86vw,360px)] flex-col border bg-panel shadow-lg',
          lado === 'izq' ? 'left-0 anim-izq' : 'right-0 anim-der',
        )}
      >
        {children}
      </aside>
    )
  }

  return (
    <aside style={{ width: panel.ancho }} className={cn('relative flex h-full shrink-0 flex-col bg-panel', lado === 'izq' ? 'border-r' : 'border-l', animacion)}>
      {children}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Redimensionar panel"
        className={cn('absolute top-0 bottom-0 z-10 w-1.5 cursor-col-resize transition-colors hover:bg-acento-borde', lado === 'izq' ? '-right-0.5' : '-left-0.5')}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          arrastre.current = { x: e.clientX, ancho: panel.ancho }
        }}
        onPointerMove={(e) => {
          const a = arrastre.current
          if (!a) return
          const dx = e.clientX - a.x
          panel.setAncho(a.ancho + (lado === 'izq' ? dx : -dx))
        }}
        onPointerUp={() => {
          arrastre.current = null
        }}
      />
    </aside>
  )
}

export type ItemRiel = { id: string; icono: LucideIcon; etiqueta: string }

/** Tira vertical de 40 px con un ícono por vista. Siempre visible; el ícono de la vista abierta queda marcado y al tocarlo se cierra. */
export function Riel({ lado, items, activo, onElegir, oculto = false }: { lado: 'izq' | 'der'; items: ItemRiel[]; activo: string | null; onElegir: (id: string) => void; oculto?: boolean }) {
  if (oculto) return null
  return (
    <nav aria-label={lado === 'izq' ? 'Categorías de componentes' : 'Paneles'} className={cn('flex h-full w-12 shrink-0 flex-col items-center gap-1.5 bg-panel py-2.5', lado === 'izq' ? 'border-r' : 'border-l')}>
      {items.map(({ id, icono: Icono, etiqueta }) => (
        <button
          key={id}
          type="button"
          title={etiqueta}
          aria-label={etiqueta}
          aria-pressed={activo === id}
          onClick={() => onElegir(id)}
          className={cn(
            'rr inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] text-muted-foreground transition-colors duration-[120ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-acento',
            activo === id && 'bg-acento-suave text-acento hover:bg-acento-suave hover:text-acento',
          )}
        >
          <Icono className="h-5 w-5" />
        </button>
      ))}
    </nav>
  )
}

export function CabeceraPanel({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b px-4">
      <h2 className="titulo-panel m-0 truncate">{titulo}</h2>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  )
}
