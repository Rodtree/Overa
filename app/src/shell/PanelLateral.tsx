import { useRef, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { ControlPanel } from './layout'
import { BotonIcono } from './ui'
import { cn } from './utils'

type Props = {
  lado: 'izq' | 'der'
  panel: ControlPanel
  /** Íconos de la tira plegada; al tocarlos se abre el panel. */
  iconosTira: { icono: LucideIcon; etiqueta: string }[]
  children: ReactNode
  oculto?: boolean
  /** En el celular no hay tira: el panel abierto se superpone al lienzo. */
  movil?: boolean
  animacion?: string
}

/** Panel lateral plegable a una tira de 40 px, con vista temporal al pasar el mouse y borde redimensionable. */
export function PanelLateral({ lado, panel, iconosTira, children, oculto = false, movil = false, animacion }: Props) {
  const [vistaTemporal, setVistaTemporal] = useState(false)
  const arrastre = useRef<{ x: number; ancho: number } | null>(null)

  if (oculto) return null

  if (movil) {
    if (!panel.abierto) return null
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

  const borde = (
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
  )

  if (panel.abierto) {
    return (
      <aside style={{ width: panel.ancho }} className={cn('relative flex h-full shrink-0 flex-col bg-panel', lado === 'izq' ? 'border-r' : 'border-l', animacion)}>
        {children}
        {borde}
      </aside>
    )
  }

  return (
    <div className="relative h-full w-10 shrink-0" onMouseLeave={() => setVistaTemporal(false)}>
      <div
        className={cn('flex h-full w-10 flex-col items-center gap-1 bg-panel py-2', lado === 'izq' ? 'border-r' : 'border-l')}
        onMouseEnter={() => setVistaTemporal(true)}
      >
        {iconosTira.map(({ icono: Icono, etiqueta }) => (
          <BotonIcono key={etiqueta} etiqueta={etiqueta} onClick={() => panel.setAbierto(true)}>
            <Icono className="h-4 w-4" />
          </BotonIcono>
        ))}
      </div>
      {vistaTemporal && (
        <aside
          style={{ width: panel.ancho }}
          className={cn('absolute top-0 bottom-0 z-30 flex flex-col border bg-panel shadow-lg', lado === 'izq' ? 'left-10 anim-izq' : 'right-10 anim-der')}
        >
          {children}
        </aside>
      )}
    </div>
  )
}

export function CabeceraPanel({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b px-3">
      <h2 className="titulo-panel m-0 truncate">{titulo}</h2>
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  )
}
