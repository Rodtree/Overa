import { useRef, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { ControlPanel } from './layout'
import { cn } from './utils'

type PropsPanel = {
  lado: 'izq' | 'der'
  panel: ControlPanel
  children: ReactNode
  oculto?: boolean
  /** En el celular el panel es una hoja que sube desde abajo, con un asa para estirarla o cerrarla. */
  movil?: boolean
}

/**
 * Panel flotante sobre el lienzo (no lo empuja: la grilla no se mueve). Entra y sale deslizándose.
 * Va dentro del contenedor del lienzo, que debe ser `relative`.
 */
export function PanelLateral({ lado, panel, children, oculto = false, movil = false }: PropsPanel) {
  const visible = panel.abierto && !oculto
  if (movil) return <HojaMovil panel={panel} visible={visible}>{children}</HojaMovil>
  return <PanelEscritorio lado={lado} panel={panel} visible={visible}>{children}</PanelEscritorio>
}

function PanelEscritorio({ lado, panel, visible, children }: { lado: 'izq' | 'der'; panel: ControlPanel; visible: boolean; children: ReactNode }) {
  const arrastre = useRef<{ x: number; ancho: number } | null>(null)
  return (
    <aside
      aria-hidden={!visible}
      inert={!visible}
      style={{ width: `min(${panel.ancho}px, calc(100% - 16px))` }}
      className={cn(
        'absolute top-2 bottom-2 z-20 flex flex-col overflow-hidden rounded-[14px] border bg-panel shadow-xl transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none',
        lado === 'izq' ? 'left-2' : 'right-2',
        visible
          ? 'translate-x-0 opacity-100'
          : cn('pointer-events-none opacity-0', lado === 'izq' ? '-translate-x-[calc(100%+16px)]' : 'translate-x-[calc(100%+16px)]'),
      )}
    >
      {children}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Redimensionar panel"
        className={cn('absolute top-0 bottom-0 z-10 w-2 cursor-col-resize transition-colors hover:bg-acento-borde', lado === 'izq' ? 'right-0' : 'left-0')}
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
        onPointerCancel={() => {
          arrastre.current = null
        }}
      />
    </aside>
  )
}

const ALTO_MEDIO = 48
const ALTO_LLENO = 88
const UMBRAL = 56

/**
 * Hoja que sube desde abajo (celular). El asa se arrastra: hacia arriba la agranda, hacia abajo la achica
 * y, si ya estaba chica, la cierra. Un toque en el asa alterna entre los dos tamaños.
 */
function HojaMovil({ panel, visible, children }: { panel: ControlPanel; visible: boolean; children: ReactNode }) {
  const [lleno, setLleno] = useState(false)
  const [dy, setDy] = useState<number | null>(null)
  const inicio = useRef(0)
  const base = lleno ? ALTO_LLENO : ALTO_MEDIO

  const soltar = () => {
    if (dy === null) return
    if (Math.abs(dy) < 6) setLleno(!lleno)
    else if (dy < -UMBRAL) setLleno(true)
    else if (dy > UMBRAL) {
      if (lleno) setLleno(false)
      else panel.setAbierto(false)
    }
    setDy(null)
  }

  return (
    <aside
      aria-hidden={!visible}
      inert={!visible}
      style={{ height: `calc(${base}% - ${dy ?? 0}px)`, maxHeight: '96%', minHeight: 120 }}
      className={cn(
        'absolute right-0 bottom-0 left-0 z-20 flex flex-col overflow-hidden rounded-t-[20px] border border-b-0 bg-panel shadow-xl',
        dy === null && 'transition-[transform,height] duration-200 ease-out motion-reduce:transition-none',
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full',
      )}
    >
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Arrastrar para agrandar, achicar o cerrar"
        className="flex h-7 shrink-0 cursor-grab touch-none items-center justify-center"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          inicio.current = e.clientY
          setDy(0)
        }}
        onPointerMove={(e) => dy !== null && setDy(e.clientY - inicio.current)}
        onPointerUp={soltar}
        onPointerCancel={() => setDy(null)}
      >
        <span className="h-1.5 w-12 rounded-full bg-border" />
      </div>
      {children}
    </aside>
  )
}

export type ItemRiel = { id: string; icono: LucideIcon; etiqueta: string }

/**
 * Tira vertical con un ícono por vista. Siempre ocupa su lugar (así el lienzo no se corre);
 * el ícono de la vista abierta queda marcado y al tocarlo se cierra.
 */
export function Riel({ lado, items, activo, onElegir, oculto = false }: { lado: 'izq' | 'der'; items: ItemRiel[]; activo: string | null; onElegir: (id: string) => void; oculto?: boolean }) {
  return (
    <nav
      aria-label={lado === 'izq' ? 'Categorías de componentes' : 'Paneles'}
      aria-hidden={oculto}
      className={cn('flex h-full w-14 shrink-0 flex-col items-center gap-1.5 bg-panel py-2.5', lado === 'izq' ? 'border-r' : 'border-l', oculto && 'invisible')}
    >
      {items.map(({ id, icono: Icono, etiqueta }) => (
        <button
          key={id}
          type="button"
          title={etiqueta}
          aria-label={etiqueta}
          aria-pressed={activo === id}
          onClick={() => onElegir(id)}
          className={cn(
            'rr inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-muted-foreground transition-colors duration-[120ms] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-acento',
            activo === id && 'bg-acento-suave text-acento hover:bg-acento-suave hover:text-acento',
          )}
        >
          <Icono className="h-6 w-6" />
        </button>
      ))}
    </nav>
  )
}

export function CabeceraPanel({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-4">
      <h2 className="titulo-panel m-0 truncate">{titulo}</h2>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  )
}
