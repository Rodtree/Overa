import { Eraser, Maximize, Minus, Plus, Redo2, RotateCw, SlidersHorizontal, Undo2, Shapes, Palette } from 'lucide-react'
import { BotonIcono } from './ui'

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
  onColor?: () => void
}

const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-border" />

/** Barra de herramientas flotante, arriba al centro del lienzo. */
export function BarraFlotante(p: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Herramientas del lienzo"
      className="anim-fundido flex max-w-[calc(100vw-16px)] items-center gap-0.5 overflow-x-auto rounded-[14px] border bg-panel p-1.5 shadow-md"
    >
      {p.onPaleta && p.editable && (
        <BotonIcono etiqueta="Componentes (A)" onClick={p.onPaleta}>
          <Shapes className="h-[22px] w-[22px]" />
        </BotonIcono>
      )}
      {p.onPropiedades && p.editable && (
        <BotonIcono etiqueta="Propiedades (P)" onClick={p.onPropiedades}>
          <SlidersHorizontal className="h-[22px] w-[22px]" />
        </BotonIcono>
      )}
      {p.onColor && p.editable && (
        <BotonIcono etiqueta="Color de los componentes" onClick={p.onColor}>
          <Palette className="h-[22px] w-[22px]" />
        </BotonIcono>
      )}
      {(p.onPaleta || p.onPropiedades) && p.editable && <Sep />}
      {p.editable && (
        <>
          <BotonIcono etiqueta="Deshacer (Ctrl Z)" disabled={!p.puedeDeshacer} onClick={p.onDeshacer}>
            <Undo2 className="h-[22px] w-[22px]" />
          </BotonIcono>
          <BotonIcono etiqueta="Rehacer (Ctrl Y)" disabled={!p.puedeRehacer} onClick={p.onRehacer}>
            <Redo2 className="h-[22px] w-[22px]" />
          </BotonIcono>
          <Sep />
          <BotonIcono etiqueta="Rotar (R)" disabled={!p.hayAlgoElegido} onClick={p.onRotar}>
            <RotateCw className="h-[22px] w-[22px]" />
          </BotonIcono>
          <BotonIcono etiqueta="Borrar (Supr)" disabled={!p.hayAlgoElegido} onClick={p.onBorrar}>
            <Eraser className="h-[22px] w-[22px]" />
          </BotonIcono>
          <Sep />
        </>
      )}
      <BotonIcono etiqueta="Alejar" onClick={p.onZoomMenos}>
        <Minus className="h-[22px] w-[22px]" />
      </BotonIcono>
      <span className="hidden w-14 shrink-0 text-center font-mono text-[13px] tabular-nums text-muted-foreground sm:inline">{p.zoom}%</span>
      <BotonIcono etiqueta="Acercar" onClick={p.onZoomMas}>
        <Plus className="h-[22px] w-[22px]" />
      </BotonIcono>
      <BotonIcono etiqueta="Ver todo el dibujo" onClick={p.onEncuadrar}>
        <Maximize className="h-[22px] w-[22px]" />
      </BotonIcono>
    </div>
  )
}
