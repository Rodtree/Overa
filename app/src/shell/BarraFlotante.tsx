import { Eraser, Maximize, Minus, Plus, Redo2, RotateCw, SlidersHorizontal, Undo2, Shapes } from 'lucide-react'
import { BotonIcono } from './ui'
import { cn } from './utils'

type Props = {
  editable: boolean
  puedeDeshacer: boolean
  puedeRehacer: boolean
  hayAlgoElegido: boolean
  /** Zoom en porcentaje. */
  zoom: number
  onDeshacer: () => void
  onRehacer: () => void
  onRotar: () => void
  onBorrar: () => void
  onZoomMenos: () => void
  onZoomMas: () => void
  onEncuadrar: () => void
  /** En el celular, los botones que abren los paneles. */
  onPaleta?: () => void
  onPropiedades?: () => void
  movil?: boolean
}

const Sep = ({ oculto = false }: { oculto?: boolean }) => (oculto ? null : <span className="mx-1 h-6 w-px shrink-0 bg-border" />)

/** Barra de herramientas flotante, arriba al centro del lienzo. */
export function BarraFlotante(p: Props) {
  const m = p.movil ?? false
  // Celular: botones más chicos, sin separadores, y propiedades/rotar/borrar solo si hay algo elegido.
  const tam = m ? 'h-9 w-9' : ''
  const ico = 'h-[22px] w-[22px]'
  return (
    <div
      role="toolbar"
      aria-label="Herramientas del lienzo"
      className={cn('anim-fundido flex max-w-[calc(100vw-16px)] items-center overflow-x-auto rounded-[14px] border bg-panel shadow-md', m ? 'gap-0 p-1' : 'gap-0.5 p-1.5')}
    >
      {p.onPaleta && p.editable && (
        <BotonIcono etiqueta="Componentes (A)" onClick={p.onPaleta} className={tam}>
          <Shapes className={ico} />
        </BotonIcono>
      )}
      {p.onPropiedades && p.editable && (!m || p.hayAlgoElegido) && (
        <BotonIcono etiqueta="Propiedades (P)" onClick={p.onPropiedades} className={tam}>
          <SlidersHorizontal className={ico} />
        </BotonIcono>
      )}
      {(p.onPaleta || p.onPropiedades) && p.editable && <Sep oculto={m} />}
      {p.editable && (
        <>
          <BotonIcono etiqueta="Deshacer (Ctrl Z)" disabled={!p.puedeDeshacer} onClick={p.onDeshacer} className={tam}>
            <Undo2 className={ico} />
          </BotonIcono>
          <BotonIcono etiqueta="Rehacer (Ctrl Y)" disabled={!p.puedeRehacer} onClick={p.onRehacer} className={tam}>
            <Redo2 className={ico} />
          </BotonIcono>
          <Sep oculto={m} />
          {(!m || p.hayAlgoElegido) && (
            <>
              <BotonIcono etiqueta="Rotar (R)" disabled={!p.hayAlgoElegido} onClick={p.onRotar} className={tam}>
                <RotateCw className={ico} />
              </BotonIcono>
              <BotonIcono etiqueta="Borrar (Supr)" disabled={!p.hayAlgoElegido} onClick={p.onBorrar} className={tam}>
                <Eraser className={ico} />
              </BotonIcono>
              <Sep oculto={m} />
            </>
          )}
        </>
      )}
      <BotonIcono etiqueta="Alejar" onClick={p.onZoomMenos} className={tam}>
        <Minus className={ico} />
      </BotonIcono>
      <span className="hidden w-14 shrink-0 text-center font-mono text-[13px] tabular-nums text-muted-foreground sm:inline">{p.zoom}%</span>
      <BotonIcono etiqueta="Acercar" onClick={p.onZoomMas} className={tam}>
        <Plus className={ico} />
      </BotonIcono>
      <BotonIcono etiqueta="Ver todo el dibujo" onClick={p.onEncuadrar} className={tam}>
        <Maximize className={ico} />
      </BotonIcono>
    </div>
  )
}
