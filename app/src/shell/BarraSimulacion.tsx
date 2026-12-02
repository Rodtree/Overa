import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ChevronUp, Info, OctagonAlert, Pause, Play, RotateCcw, StepForward } from 'lucide-react'
import type { Sim } from '../useSimulacion'
import { BotonIcono, Kbd } from './ui'
import { cn } from './utils'

const VELOCIDADES = [
  { valor: 1, rotulo: 'Tiempo real' },
  { valor: 0.1, rotulo: 'Lenta ×0,1' },
  { valor: 0.01, rotulo: 'Muy lenta ×0,01' },
]

type Aviso = { tipo: 'falla' | 'aviso' | 'info'; texto: string }

/** Todo lo que el motor avisó, ordenado: fallas, advertencias y el aviso suelto de la interfaz. */
function avisosDe(sim: Sim): Aviso[] {
  const { carga, estado, aviso } = sim
  const r: Aviso[] = []
  if (carga.fase === 'error') r.push({ tipo: 'falla', texto: `No se pudo cargar el motor: ${carga.mensaje}` })
  if (carga.fase === 'esquema') for (const m of carga.errores) r.push({ tipo: 'falla', texto: m })
  for (const m of estado?.mensajesFallas ?? []) r.push({ tipo: 'falla', texto: m })
  for (const m of estado?.mensajesAdvertencias ?? []) r.push({ tipo: 'aviso', texto: m })
  if (aviso) r.push({ tipo: 'falla', texto: aviso })
  return r
}

const ICONO = { falla: OctagonAlert, aviso: AlertTriangle, info: Info } as const
const COLOR = { falla: 'text-falla', aviso: 'text-aviso', info: 'text-acento' } as const

function Lista({ avisos, simulando }: { avisos: Aviso[]; simulando: boolean }) {
  if (!avisos.length)
    return <p className="m-0 p-3 text-[12px] text-muted-foreground">{simulando ? 'Sin avisos por ahora.' : 'Sin avisos. Tocá Simular para probar el esquema.'}</p>
  return (
    <ul className="m-0 list-none divide-y p-0">
      {avisos.map((a, i) => {
        const Icono = ICONO[a.tipo]
        return (
          <li key={i} className={cn('grid grid-cols-[16px_minmax(0,1fr)] items-start gap-2 px-3 py-1.5 text-[12.5px]', a.tipo === 'falla' ? 'anim-destello' : 'anim-abajo')}>
            <Icono className={cn('mt-0.5 h-3.5 w-3.5', COLOR[a.tipo])} />
            <span className="min-w-0">{a.texto}</span>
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
    <span className="w-[86px] shrink-0 font-mono text-[13px] tabular-nums">
      {String(m).padStart(2, '0')}:{(s - m * 60).toFixed(1).padStart(4, '0')} s
    </span>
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
}

/** Barra inferior de 40 px: reloj, estado, avisos y velocidad. Se expande hacia arriba con la lista de avisos. */
export function BarraSimulacion({ sim, simulando, expandido, altura, onAlternar, onAltura, movil = false }: Props) {
  const arrastre = useRef<{ y: number; h: number } | null>(null)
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
          <div className="flex h-8 shrink-0 items-center border-b px-3">
            <h2 className="titulo-panel m-0">Avisos y fallas</h2>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" data-testid="resultado">
            <Lista avisos={avisos} simulando={simulando} />
          </div>
        </div>
      )}
      <div className="flex h-10 items-center gap-1 overflow-x-auto px-2 sm:gap-3 sm:px-3">
        <Reloj reloj={sim.reloj} />
        <span className="flex shrink-0 items-center gap-1.5 text-[12px]">
          <span className={cn('h-2 w-2 rounded-full', simulando && !pausado ? 'bg-energizado' : simulando ? 'bg-aviso' : 'bg-muted-foreground')} />
          {simulando ? (pausado ? 'En pausa' : 'Simulando') : 'Detenido'}
        </span>
        <button
          type="button"
          onClick={onAlternar}
          aria-expanded={expandido}
          className="rr flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] px-2 text-[12px] hover:bg-muted"
        >
          <AlertTriangle className={cn('h-3.5 w-3.5', fallas ? 'text-falla' : 'text-muted-foreground')} />
          <span className="font-mono">{avisos.length}</span>
          <span className="hidden sm:inline">{avisos.length === 1 ? 'aviso' : 'avisos'}</span>
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {simulando && (
            <>
              <BotonIcono etiqueta={pausado ? 'Reanudar' : 'Pausa'} onClick={() => sim.setVelocidad(pausado ? velocidadElegida : 0)} className={movil ? 'h-9 w-9' : ''}>
                {pausado ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </BotonIcono>
              <BotonIcono etiqueta="Siguiente cambio" disabled={!pausado} onClick={sim.pasoAPaso} className={movil ? 'h-9 w-9' : ''}>
                <StepForward className="h-3.5 w-3.5" />
              </BotonIcono>
              <BotonIcono etiqueta="Reiniciar la simulación" disabled={!reiniciando} onClick={sim.reiniciar} className={movil ? 'h-9 w-9' : ''}>
                <RotateCcw className="h-3.5 w-3.5" />
              </BotonIcono>
              <select
                aria-label="Velocidad"
                value={velocidadElegida}
                onChange={(e) => sim.setVelocidad(Number(e.target.value))}
                className="rr h-7 max-w-[130px] cursor-pointer bg-panel text-[12px] text-muted-foreground hover:bg-muted"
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
                <ChevronUp className={cn('h-4 w-4 transition-transform duration-150', expandido && 'rotate-180')} />
              </BotonIcono>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
