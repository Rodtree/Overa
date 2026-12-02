import { useEffect, useRef, useState, type ReactNode } from 'react'
import { HelpCircle, MoreHorizontal, Palette, Shapes, BookOpen, Moon, Play, Square, Sun } from 'lucide-react'
import { Logo } from './Logo'
import { BotonIcono } from './ui'
import { cn } from './utils'

export type PestanaApp = 'editor' | 'ejemplos'

type Props = {
  /** Menú Archivo. */
  archivo: ReactNode
  /** Campo del título del esquema. */
  titulo: ReactNode
  /** Aviso corto de la última acción (guardado, link copiado…). */
  aviso?: ReactNode
  pestana: PestanaApp
  onPestana: (p: PestanaApp) => void
  oscuro: boolean
  onTema: () => void
  simulando: boolean
  onSimular: () => void
  /** Mostrar el título (solo en la pestaña Editor). */
  conTitulo?: boolean
  /** Sin esquema para simular (pestaña Ejemplos): el botón no se muestra. */
  sinSimular?: boolean
  movil?: boolean
  /** Celular: abre la ayuda desde el menú «⋯». */
  onAyuda?: () => void
  /** Celular: abre el panel de color desde el menú «⋯». */
  onColor?: () => void
}

export function BotonSimular({ simulando, onSimular, className, etiquetaOculta = false }: { simulando: boolean; onSimular: () => void; className?: string; etiquetaOculta?: boolean }) {
  return (
    <button
      type="button"
      onClick={onSimular}
      className={cn(
        'rr inline-flex h-10 items-center gap-2 rounded-[12px] px-3 sm:px-4 text-[14px] font-semibold transition-colors',
        simulando ? 'bg-falla text-primary-foreground hover:opacity-90' : 'bg-energizado text-energizado-foreground hover:bg-energizado-hover',
        className,
      )}
    >
      {simulando ? <Square className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
      <span className={etiquetaOculta ? 'sr-only' : undefined}>{simulando ? 'Detener' : 'Simular'}</span>
    </button>
  )
}

function ItemMenu({ icono, texto, onClick, cerrar }: { icono: ReactNode; texto: string; onClick: () => void; cerrar: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="rr flex h-12 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15px] hover:bg-muted"
      onClick={() => {
        cerrar()
        onClick()
      }}
    >
      {icono}
      {texto}
    </button>
  )
}

/** Menú «⋯» del celular: lo que en la compu tiene su propio botón (tema, ayuda). */
function MenuMas({ oscuro, onTema, onAyuda, onColor, pestana, onPestana }: { oscuro: boolean; onTema: () => void; onAyuda?: () => void; onColor?: () => void; pestana: PestanaApp; onPestana: (p: PestanaApp) => void }) {
  const [abierto, setAbierto] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', esc)
    }
  }, [abierto])
  return (
    <div ref={caja} className="contents">
      <BotonIcono etiqueta="Más opciones" activo={abierto} onClick={() => setAbierto(!abierto)} className="h-10 w-10">
        <MoreHorizontal className="h-5 w-5" />
      </BotonIcono>
      {abierto && (
        <div role="menu" className="anim-fundido absolute top-[54px] right-2 z-50 w-[min(260px,calc(100vw-16px))] rounded-[14px] border bg-panel p-1.5 shadow-xl">
          {pestana === 'editor' ? (
            <ItemMenu cerrar={() => setAbierto(false)} icono={<BookOpen className="h-5 w-5" />} texto="Ver ejemplos" onClick={() => onPestana('ejemplos')} />
          ) : (
            <ItemMenu cerrar={() => setAbierto(false)} icono={<Shapes className="h-5 w-5" />} texto="Volver al editor" onClick={() => onPestana('editor')} />
          )}
          {pestana === 'editor' && onColor && <ItemMenu cerrar={() => setAbierto(false)} icono={<Palette className="h-5 w-5" />} texto="Color de los componentes" onClick={onColor} />}
          <ItemMenu cerrar={() => setAbierto(false)} icono={oscuro ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />} texto={oscuro ? 'Modo claro' : 'Modo oscuro'} onClick={onTema} />
          {pestana === 'editor' && onAyuda && <ItemMenu cerrar={() => setAbierto(false)} icono={<HelpCircle className="h-5 w-5" />} texto="Ayuda y atajos" onClick={onAyuda} />}
        </div>
      )}
    </div>
  )
}

/** Barra superior de 48 px: marca, archivo, título del esquema, tema, pestañas y Simular. */
export function BarraSuperior(p: Props) {
  return (
    <header className="relative z-40 grid h-14 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-panel px-2 sm:px-3">
      <div className="flex items-center gap-1 sm:gap-2">
        <Logo className="h-8 w-8" />
        {!p.movil && <span className="text-[16px] font-semibold tracking-tight">Overá</span>}
        <span className="mx-1 hidden h-5 w-px bg-border sm:inline" />
        {p.archivo}
      </div>
      <div className="flex min-w-0 items-center justify-center gap-2">
        {p.conTitulo !== false && <div className={p.movil ? 'min-w-0 flex-1' : 'contents'}>{p.titulo}</div>}
        {p.aviso}
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        {p.movil ? (
          <MenuMas oscuro={p.oscuro} onTema={p.onTema} onAyuda={p.onAyuda} onColor={p.onColor} pestana={p.pestana} onPestana={p.onPestana} />
        ) : (
          <BotonIcono etiqueta={p.oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro'} onClick={p.onTema}>
            {p.oscuro ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </BotonIcono>
        )}
        <div role="tablist" aria-label="Vista" className={cn('h-10 items-center rounded-[12px] border p-1', p.movil ? 'hidden' : 'flex')}>
          {(['editor', 'ejemplos'] as const).map((v) => (
            <button
              key={v}
              role="tab"
              type="button"
              aria-selected={p.pestana === v}
              onClick={() => p.onPestana(v)}
              className={cn(
                'rr h-8 rounded-[10px] px-2 text-[13.5px] text-muted-foreground transition-colors duration-[120ms] hover:text-foreground sm:px-3.5 sm:text-[14px]',
                p.pestana === v && 'bg-acento-suave font-medium text-acento hover:text-acento',
              )}
            >
              {v === 'editor' ? 'Editor' : 'Ejemplos'}
            </button>
          ))}
        </div>
        {!p.sinSimular && <BotonSimular simulando={p.simulando} onSimular={p.onSimular} etiquetaOculta={p.movil} />}
      </div>
    </header>
  )
}
