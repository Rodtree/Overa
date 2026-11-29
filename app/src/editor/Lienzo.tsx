import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import type { Esquema, PuntoConexion } from '../motor-pkg/motor.js'
import { Dibujo } from './Dibujo'
import { cablear, conectados, mover, posicionBorne, posicionesBornes, ruta } from './estado'
import { G, ajustar, caja, girar, simbolo, type Punto } from './simbolos'

export type Seleccion = { tipo: 'componente' | 'cable'; id: string } | null

export interface Vista {
  ox: number
  oy: number
  escala: number
}

interface Props {
  esquema: Esquema
  seleccion: Seleccion
  vista: Vista
  editable: boolean
  setVista: (v: Vista) => void
  setSeleccion: (s: Seleccion) => void
  /** `registrar`: guardar el esquema anterior para poder deshacer. */
  cambiar: (e: Esquema, registrar: boolean) => void
  cableando: PuntoConexion | null
  setCableando: (p: PuntoConexion | null) => void
}

type Arrastre =
  | { tipo: 'mover'; id: string; dx: number; dy: number; movio: boolean }
  | { tipo: 'desplazar'; x0: number; y0: number; ox: number; oy: number; movio: boolean }

export const ESCALA_MIN = 0.3
export const ESCALA_MAX = 3

export function Lienzo(p: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const arrastre = useRef<Arrastre | null>(null)
  const [cursor, setCursor] = useState<Punto | null>(null)
  const { esquema, vista } = p

  const aMundo = (e: { clientX: number; clientY: number }): Punto => {
    const r = svg.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left - vista.ox) / vista.escala, y: (e.clientY - r.top - vista.oy) / vista.escala }
  }

  // Zoom con la rueda, centrado en el puntero. Necesita un listener no pasivo para frenar el scroll.
  const vistaRef = useRef(vista)
  useEffect(() => {
    vistaRef.current = vista
  }, [vista])
  const { setVista } = p
  useEffect(() => {
    const el = svg.current!
    const rueda = (e: WheelEvent) => {
      e.preventDefault()
      const v = vistaRef.current
      const r = el.getBoundingClientRect()
      const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, v.escala * Math.exp(-e.deltaY * 0.0015)))
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      setVista({ escala, ox: mx - ((mx - v.ox) * escala) / v.escala, oy: my - ((my - v.oy) * escala) / v.escala })
    }
    el.addEventListener('wheel', rueda, { passive: false })
    return () => el.removeEventListener('wheel', rueda)
  }, [setVista])

  const empezar = (e: PE, a: Arrastre) => {
    svg.current!.setPointerCapture(e.pointerId)
    arrastre.current = a
  }

  const alMover = (e: PE) => {
    const m = aMundo(e)
    if (p.cableando) setCursor(m)
    const a = arrastre.current
    if (!a) return
    if (a.tipo === 'desplazar') {
      const dx = e.clientX - a.x0
      const dy = e.clientY - a.y0
      if (Math.abs(dx) + Math.abs(dy) > 3) a.movio = true
      if (a.movio) p.setVista({ ...vista, ox: a.ox + dx, oy: a.oy + dy })
      return
    }
    const comp = esquema.componentes.find((c) => c.id === a.id)
    if (!comp) return
    const x = ajustar(m.x - a.dx)
    const y = ajustar(m.y - a.dy)
    if (x === comp.x && y === comp.y) return
    p.cambiar(mover(esquema, a.id, x, y), !a.movio)
    a.movio = true
  }

  const alSoltar = () => {
    const a = arrastre.current
    arrastre.current = null
    if (a?.tipo === 'desplazar' && !a.movio) {
      p.setSeleccion(null)
      p.setCableando(null)
    }
  }

  const tocarBorne = (e: PE, punto: PuntoConexion) => {
    if (!p.editable) return
    e.stopPropagation()
    if (!p.cableando) {
      p.setCableando(punto)
      setCursor(posicionBorne(esquema, punto) ?? null)
      return
    }
    const [nuevo, id] = cablear(esquema, p.cableando, punto)
    if (id) {
      p.cambiar(nuevo, true)
      p.setSeleccion({ tipo: 'cable', id })
    }
    p.setCableando(null)
  }

  const unidos = conectados(esquema)
  const origen = p.cableando && posicionBorne(esquema, p.cableando)

  return (
    <svg
      ref={svg}
      className={`lienzo ${p.cableando ? 'cableando' : ''}`}
      onPointerDown={(e) => empezar(e, { tipo: 'desplazar', x0: e.clientX, y0: e.clientY, ox: vista.ox, oy: vista.oy, movio: false })}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={alSoltar}
      role="application"
      aria-label="Lienzo del esquema"
    >
      <defs>
        <pattern id="grilla" width={G} height={G} patternUnits="userSpaceOnUse" x={-G / 2} y={-G / 2}>
          <circle cx={G / 2} cy={G / 2} r={0.9} className="punto-grilla" />
        </pattern>
      </defs>
      <g transform={`translate(${vista.ox} ${vista.oy}) scale(${vista.escala})`}>
        <rect x={-20000} y={-20000} width={40000} height={40000} fill="url(#grilla)" />

        {esquema.cables.map((w) => {
          const a = posicionBorne(esquema, w.desde)
          const b = posicionBorne(esquema, w.hasta)
          if (!a || !b) return null
          const elegido = p.seleccion?.tipo === 'cable' && p.seleccion.id === w.id
          const d = ruta(a, b)
          return (
            <g
              key={w.id}
              className={`cable ${elegido ? 'elegido' : ''}`}
              onPointerDown={(e) => {
                if (!p.editable || p.cableando) return
                e.stopPropagation()
                p.setSeleccion({ tipo: 'cable', id: w.id })
              }}
            >
              <path d={d} className="toque" />
              <path d={d} />
            </g>
          )
        })}

        {esquema.componentes.map((c) => {
          const def = simbolo(c.simbolo)
          if (!def) return null
          const elegido = p.seleccion?.tipo === 'componente' && p.seleccion.id === c.id
          const k = caja(def)
          const bornes = posicionesBornes(c)
          // Caja girada, para ubicar la designación a la izquierda.
          const esquinas = [
            girar({ x: k.x, y: k.y }, c.rotacion ?? 0),
            girar({ x: k.x + k.w, y: k.y + k.h }, c.rotacion ?? 0),
          ]
          const izq = c.x + Math.min(...esquinas.map((q) => q.x)) * G
          const medio = c.y + ((esquinas[0].y + esquinas[1].y) / 2) * G
          const centro = {
            x: bornes.reduce((s, b) => s + b.p.x, 0) / bornes.length,
            y: bornes.reduce((s, b) => s + b.p.y, 0) / bornes.length,
          }
          return (
            <g key={c.id} className={`componente ${elegido ? 'elegido' : ''}`}>
              <g
                transform={`translate(${c.x} ${c.y}) rotate(${c.rotacion ?? 0})`}
                onPointerDown={(e) => {
                  if (!p.editable || p.cableando) return
                  e.stopPropagation()
                  p.setSeleccion({ tipo: 'componente', id: c.id })
                  const m = aMundo(e)
                  empezar(e, { tipo: 'mover', id: c.id, dx: m.x - c.x, dy: m.y - c.y, movio: false })
                }}
              >
                <rect className="toque" x={k.x * G} y={k.y * G} width={k.w * G} height={Math.max(k.h, 1) * G} />
                <Dibujo def={def} />
              </g>
              <text x={izq - 4} y={medio + 4} textAnchor="end" className="designacion">
                {c.nombre}
              </text>
              {bornes.map(({ borne, p: q }) => {
                const conectado = unidos.has(`${c.id}:${borne}`)
                const vertical = Math.abs(centro.y - q.y) > 1
                const tx = vertical ? q.x + 5 : q.x + (centro.x > q.x ? 4 : -4)
                const ty = vertical ? q.y + (centro.y > q.y ? 12 : -4) : q.y - 6
                const anchor = vertical ? 'start' : centro.x > q.x ? 'start' : 'end'
                const esOrigen = p.cableando?.componente === c.id && p.cableando.borne === borne
                return (
                  <g key={borne}>
                    <text x={tx} y={ty} textAnchor={anchor} className="rotulo-borne">
                      {borne}
                    </text>
                    <circle
                      cx={q.x}
                      cy={q.y}
                      r={3.5}
                      className={`borne ${conectado ? 'conectado' : 'suelto'} ${esOrigen ? 'origen' : ''}`}
                    />
                    <circle
                      cx={q.x}
                      cy={q.y}
                      r={9}
                      className="toque-borne"
                      onPointerDown={(e) => tocarBorne(e, { componente: c.id, borne })}
                    >
                      <title>{`${c.nombre}:${borne}`}</title>
                    </circle>
                  </g>
                )
              })}
            </g>
          )
        })}

        {origen && cursor && <path d={ruta(origen, { x: ajustar(cursor.x), y: ajustar(cursor.y) })} className="cable provisorio" />}
      </g>
    </svg>
  )
}
