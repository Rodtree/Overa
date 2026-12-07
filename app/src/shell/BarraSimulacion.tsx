import { avisosDe, type Aviso, type Objetivo } from './avisos'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AlertTriangle, ChevronUp, Gauge, Info, OctagonAlert, Pause, Play, RotateCcw, StepForward } from 'lucide-react'
import type { Sim } from '../useSimulacion'
import { BotonIcono, Kbd } from './ui'
import { cn } from './utils'
import { infoVariable, leerNumero, numero, VARIABLES } from '../editor/variables'

const VELOCIDADES = [
  { valor: 1, rotulo: 'Tiempo real' },
  { valor: 0.1, rotulo: 'Lenta ×0,1' },
  { valor: 0.01, rotulo: 'Muy lenta ×0,01' },
]

const ICONO = { falla: OctagonAlert, aviso: AlertTriangle, info: Info } as const
const COLOR = { falla: 'text-falla', aviso: 'text-aviso', info: 'text-acento' } as const

function Lista({ avisos, simulando, onResaltar }: { avisos: Aviso[]; simulando: boolean; onResaltar?: (o: Objetivo) => void }) {
  if (!avisos.length)
    return <p className="m-0 p-3 text-[13px] text-muted-foreground">{simulando ? 'Sin avisos por ahora.' : 'Sin avisos. Tocá Simular para probar el esquema.'}</p>
  return (
    <ul className="m-0 list-none divide-y p-0">
      {avisos.map((a, i) => {
        const Icono = ICONO[a.tipo]
        return (
          <li key={i} className={cn('grid grid-cols-[16px_minmax(0,1fr)] items-start gap-2 px-3 py-1.5 text-[13.5px]', a.tipo === 'falla' ? 'anim-destello' : 'anim-abajo')}>
            <Icono className={cn('mt-0.5 h-5 w-5', COLOR[a.tipo])} />
            {a.objetivo && onResaltar ? (
              <button type="button" className="rr min-w-0 text-left underline decoration-dotted underline-offset-2 hover:text-acento" title="Mostrar en el dibujo" onClick={() => onResaltar(a.objetivo!)}>
                {a.texto}
              </button>
            ) : (
              <span className="min-w-0">{a.texto}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** El reloj se refresca solo, 10 veces por segundo, sin redibujar el lienzo. */
function Reloj({ reloj }: { reloj: { readonly current: number } }) {
  const [t, setT] = useState(reloj.current)
  useEffect(() => {
    const id = setInterval(() => setT(reloj.current), 100)
    return () => clearInterval(id)
  }, [reloj])
  const s = t / 1000
  const m = Math.floor(s / 60)
  return (
    <span className="w-[104px] shrink-0 font-mono text-[15px] tabular-nums">
      {String(m).padStart(2, '0')}:{(s - m * 60).toFixed(1).padStart(4, '0')} s
    </span>
  )
}

/** Una variable global: deslizador y campo numérico. Los sensores que la miden reaccionan al cambiarla. */
function FilaVariable({ nombre, valor, onCambio }: { nombre: string; valor: number; onCambio: (n: number) => void }) {
  const info = infoVariable(nombre)!
  // Mientras se escribe se muestra lo escrito; si no, el valor actual (que también cambia con el deslizador).
  const [escrito, setEscrito] = useState<string | null>(null)
  const texto = escrito ?? numero(valor)
  const confirmar = () => {
    const n = leerNumero(texto)
    if (n !== null) onCambio(n)
    setEscrito(null)
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
      <label htmlFor={`var-${nombre}`} className="text-[13.5px]">
        {info.rotulo}
      </label>
      <div className="flex items-center justify-end gap-1 sm:order-3">
        <input
          aria-label={`${info.rotulo} (${info.unidad})`}
          className="h-8 w-20 rounded-[8px] border bg-background px-2 text-right font-mono text-[13.5px] tabular-nums"
          inputMode="decimal"
          value={texto}
          onChange={(e) => setEscrito(e.target.value)}
          onBlur={confirmar}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="w-8 text-[12.5px] text-muted-foreground">{info.unidad}</span>
      </div>
      <input
        id={`var-${nombre}`}
        type="range"
        className="var-slider col-span-2 sm:col-span-1 sm:order-2"
        style={{ '--gradiente': info.gradiente } as CSSProperties}
        min={info.min}
        max={info.max}
        step={info.paso}
        value={Math.min(info.max, Math.max(info.min, valor))}
        onChange={(e) => onCambio(Number(e.target.value))}
      />
    </div>
  )
}

function PanelVariables({ sim }: { sim: Sim }) {
  const valores = new Map((sim.estado?.variables ?? []).map((v) => [v.nombre, v.valor]))
  return (
    <div className="divide-y">
      <p className="m-0 px-3 py-2 text-[13px] text-muted-foreground">
        Cambiá el ambiente mientras simulás: los sensores configurados «según» una de estas magnitudes (en Propiedades) se accionan al llegar a su consigna.
      </p>
      {VARIABLES.map((v) => (
        <FilaVariable key={v.nombre} nombre={v.nombre} valor={valores.get(v.nombre) ?? v.inicial} onCambio={(n) => sim.accionar({ tipo: 'fijar_variable', variable: v.nombre, valor: n })} />
      ))}
    </div>
  )
}

type Props = {
  sim: Sim
  simulando: boolean
  expandido: boolean
  altura: number
  onAlternar: () => void
  onAltura: (h: number) => void
  movil?: boolean
  /** Al tocar un aviso, resalta en el dibujo lo que señala. */
  onResaltar?: (o: Objetivo) => void
}

/** Barra inferior de 40 px: reloj, estado, avisos y velocidad. Se expande hacia arriba con la lista de avisos. */
export function BarraSimulacion({ sim, simulando, expandido, altura, onAlternar, onAltura, movil = false, onResaltar }: Props) {
  const arrastre = useRef<{ y: number; h: number } | null>(null)
  const [vista, setVista] = useState<'avisos' | 'variables'>('avisos')
  const avisos = avisosDe(sim)
  const fallas = avisos.filter((a) => a.tipo === 'falla').length
  const pausado = sim.velocidad === 0
  const velocidadElegida = pausado ? 1 : sim.velocidad
  const reiniciando = simulando && sim.carga.fase === 'listo'

  return (
    <section aria-label="Simulación" className="relative shrink-0 border-t bg-panel">
      {expandido && (
        <div style={{ height: altura }} className="anim-abajo relative flex flex-col border-b">
          <div
            role="separator"
            aria-label="Ajustar altura"
            className="absolute -top-0.5 right-0 left-0 z-10 h-1.5 cursor-row-resize hover:bg-acento-borde"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              arrastre.current = { y: e.clientY, h: altura }
            }}
            onPointerMove={(e) => {
              const a = arrastre.current
              if (a) onAltura(a.h - (e.clientY - a.y))
            }}
            onPointerUp={() => {
              arrastre.current = null
            }}
          />
          <div className="flex h-8 shrink-0 items-center gap-1 border-b px-3">
            {(['avisos', 'variables'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setVista(v)}
                aria-pressed={vista === v}
                className={cn('rr titulo-panel m-0 h-7 rounded-[8px] px-2', vista === v ? 'bg-acento-suave text-acento' : 'hover:bg-muted')}
              >
                {v === 'avisos' ? 'Avisos y fallas' : 'Sensores'}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" data-testid="resultado">
            {vista === 'avisos' ? <Lista avisos={avisos} simulando={simulando} onResaltar={onResaltar} /> : simulando ? <PanelVariables sim={sim} /> : <p className="m-0 p-3 text-[13px] text-muted-foreground">Tocá Simular para cambiar la temperatura, la presión y lo demás que miden los sensores.</p>}
          </div>
        </div>
      )}
      <div className="flex h-12 items-center gap-1 overflow-x-auto px-2 sm:gap-4 sm:px-4">
        <Reloj reloj={sim.reloj} />
        <span className="flex shrink-0 items-center gap-2 text-[13.5px]">
          <span className={cn('h-2 w-2 rounded-full', simulando && !pausado ? 'bg-energizado' : simulando ? 'bg-aviso' : 'bg-muted-foreground')} />
          {simulando ? (pausado ? 'En pausa' : 'Simulando') : 'Detenido'}
        </span>
        <button
          type="button"
          onClick={() => {
            if (!expandido || vista !== 'avisos') setVista('avisos')
            if (!expandido || vista === 'avisos') onAlternar()
          }}
          aria-expanded={expandido && vista === 'avisos'}
          className="rr flex h-9 shrink-0 items-center gap-2 rounded-[12px] px-2.5 text-[13.5px] hover:bg-muted"
        >
          <AlertTriangle className={cn('h-5 w-5', fallas ? 'text-falla' : 'text-muted-foreground')} />
          <span className="font-mono">{avisos.length}</span>
          <span className="hidden sm:inline">{avisos.length === 1 ? 'aviso' : 'avisos'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setVista('variables')
            if (!expandido) onAlternar()
            else if (vista === 'variables') onAlternar()
          }}
          aria-expanded={expandido && vista === 'variables'}
          className="rr flex h-9 shrink-0 items-center gap-2 rounded-[12px] px-2.5 text-[13.5px] hover:bg-muted"
        >
          <Gauge className="h-5 w-5 text-muted-foreground" />
          <span className="hidden sm:inline">Sensores</span>
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {simulando && (
            <>
              <BotonIcono etiqueta={pausado ? 'Reanudar' : 'Pausa'} onClick={() => sim.setVelocidad(pausado ? velocidadElegida : 0)} className={movil ? 'h-10 w-10' : ''}>
                {pausado ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
              </BotonIcono>
              <BotonIcono etiqueta="Siguiente cambio" disabled={!pausado} onClick={sim.pasoAPaso} className={movil ? 'h-10 w-10' : ''}>
                <StepForward className="h-5 w-5" />
              </BotonIcono>
              <BotonIcono etiqueta="Reiniciar la simulación" disabled={!reiniciando} onClick={sim.reiniciar} className={movil ? 'h-10 w-10' : ''}>
                <RotateCcw className="h-5 w-5" />
              </BotonIcono>
              <select
                aria-label="Velocidad"
                value={velocidadElegida}
                onChange={(e) => sim.setVelocidad(Number(e.target.value))}
                className="rr h-9 max-w-[150px] cursor-pointer bg-panel text-[13.5px] text-muted-foreground hover:bg-muted"
              >
                {VELOCIDADES.map((v) => (
                  <option key={v.valor} value={v.valor}>
                    {v.rotulo}
                  </option>
                ))}
              </select>
            </>
          )}
          {!movil && (
            <>
              <span className="mx-1 hidden lg:inline">
                <Kbd>S</Kbd>
              </span>
              <BotonIcono etiqueta={expandido ? 'Contraer panel' : 'Expandir panel'} onClick={onAlternar}>
                <ChevronUp className={cn('h-5 w-5 transition-transform duration-150', expandido && 'rotate-180')} />
              </BotonIcono>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
