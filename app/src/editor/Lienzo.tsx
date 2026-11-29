import { useEffect, useRef, useState, type MouseEvent as ME, type PointerEvent as PE } from 'react'
import type { Esquema, PuntoConexion } from '../motor-pkg/motor.js'
import { Dibujo } from './Dibujo'
import { cablear, conectados, dividirCable, mover, moverQuiebre, posicionBorne, posicionesBornes, ruta, vertices } from './estado'
import { G, ajustar, caja, girar, simbolo, type Punto } from './simbolos'

/** Cable a medio hacer: desde qué borne sale y por qué quiebres pasa. */
export type Cableado = { desde: PuntoConexion; puntos: Punto[] } | null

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
  cableando: Cableado
  setCableando: (c: Cableado) => void
}

type Arrastre =
  | { tipo: 'mover'; id: string; dx: number; dy: number; movio: boolean; union?: PuntoConexion }
  | { tipo: 'quiebre'; cable: string; i: number; movio: boolean }
  | { tipo: 'pinza'; d0: number; m0: Punto; v0: Vista }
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

  /** Sigue al puntero aunque salga del lienzo. Si el navegador ya no lo tiene activo, no pasa nada. */
  const capturar = (id: number) => {
    try {
      svg.current!.setPointerCapture(id)
    } catch {
      // Puntero ya soltado: se ignora.
    }
  }

  const empezar = (e: PE, a: Arrastre) => {
    if (arrastre.current?.tipo === 'pinza') return
    capturar(e.pointerId)
    arrastre.current = a
  }

  // Dedos apoyados (el mouse no cuenta), para el zoom con dos dedos.
  const punteros = useRef(new Map<number, Punto>())
  const pinza = () => {
    const [a, b] = [...punteros.current.values()]
    const r = svg.current!.getBoundingClientRect()
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top } }
  }

  /** Se mira antes que los componentes: filtra botones y arranca la pinza al apoyar el segundo dedo. */
  const alApoyar = (e: PE) => {
    // Solo el botón izquierdo del mouse dibuja; el derecho y la rueda no hacen nada.
    if (e.pointerType === 'mouse' && e.button !== 0) {
      e.stopPropagation()
      return
    }
    if (e.pointerType === 'mouse') return
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (punteros.current.size === 2) {
      e.stopPropagation()
      const { d, m } = pinza()
      for (const id of punteros.current.keys()) capturar(id)
      arrastre.current = { tipo: 'pinza', d0: d, m0: m, v0: vista }
    } else if (punteros.current.size > 2) e.stopPropagation()
  }

  const alMover = (e: PE) => {
    if (punteros.current.has(e.pointerId)) punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const m = aMundo(e)
    if (p.cableando) setCursor(m)
    const a = arrastre.current
    if (!a) return
    // El botón se soltó fuera de la ventana o detrás de un menú: se corta el arrastre.
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      arrastre.current = null
      return
    }
    if (a.tipo === 'pinza') {
      if (punteros.current.size < 2) return
      const { d, m: medio } = pinza()
      const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, (a.v0.escala * d) / a.d0))
      const f = escala / a.v0.escala
      p.setVista({ escala, ox: medio.x - (a.m0.x - a.v0.ox) * f, oy: medio.y - (a.m0.y - a.v0.oy) * f })
      return
    }
    if (a.tipo === 'desplazar') {
      const dx = e.clientX - a.x0
      const dy = e.clientY - a.y0
      if (Math.abs(dx) + Math.abs(dy) > 3) a.movio = true
      if (a.movio) p.setVista({ ...vista, ox: a.ox + dx, oy: a.oy + dy })
      return
    }
    if (a.tipo === 'quiebre') {
      const q = { x: ajustar(m.x), y: ajustar(m.y) }
      const actual = esquema.cables.find((w) => w.id === a.cable)?.puntos?.[a.i]
      if (!actual || (actual.x === q.x && actual.y === q.y)) return
      p.cambiar(moverQuiebre(esquema, a.cable, a.i, q), !a.movio)
      a.movio = true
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

  const alSoltar = (e: PE) => {
    punteros.current.delete(e.pointerId)
    const a = arrastre.current
    if (a?.tipo === 'pinza') {
      // Al levantar un dedo termina la pinza; no se toma como toque.
      if (punteros.current.size < 2) arrastre.current = null
      return
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return
    arrastre.current = null
    if (a?.tipo === 'desplazar' && !a.movio) {
      // Tocar el fondo mientras se cablea deja un quiebre; si no, deselecciona.
      if (p.cableando) {
        const m = aMundo(e)
        p.setCableando({ ...p.cableando, puntos: [...p.cableando.puntos, { x: ajustar(m.x), y: ajustar(m.y) }] })
      } else p.setSeleccion(null)
    }
    // Tocar un punto de unión sin arrastrarlo empieza un cable desde ahí.
    if (a?.tipo === 'mover' && a.union && !a.movio) p.setCableando({ desde: a.union, puntos: [] })
  }

  /** Tocar un componente (o su designación): se elige y se puede arrastrar. */
  const tomar = (e: PE, id: string, x: number, y: number) => {
    if (!p.editable || p.cableando) return
    e.stopPropagation()
    p.setSeleccion({ tipo: 'componente', id })
    const m = aMundo(e)
    empezar(e, { tipo: 'mover', id, dx: m.x - x, dy: m.y - y, movio: false })
  }

  const tocarBorne = (e: PE, punto: PuntoConexion) => {
    if (!p.editable) return
    e.stopPropagation()
    if (!p.cableando) {
      p.setCableando({ desde: punto, puntos: [] })
      setCursor(posicionBorne(esquema, punto) ?? null)
      return
    }
    const [nuevo, id] = cablear(esquema, p.cableando.desde, punto, p.cableando.puntos)
    if (id) {
      p.cambiar(nuevo, true)
      p.setSeleccion({ tipo: 'cable', id })
    }
    p.setCableando(null)
  }

  const unidos = conectados(esquema)
  // Área de toque de los bornes: no menos de ~10 px en pantalla aunque se aleje el zoom.
  const radioToque = Math.min(18, Math.max(9, 12 / vista.escala))
  const origen = p.cableando && posicionBorne(esquema, p.cableando.desde)

  /** Toque sobre un cable: si se está cableando, termina ahí con un punto de unión. */
  const tocarCable = (e: PE, cableId: string) => {
    if (!p.editable) return
    e.stopPropagation()
    if (!p.cableando) {
      p.setSeleccion({ tipo: 'cable', id: cableId })
      return
    }
    const [partido, union] = dividirCable(esquema, cableId, aMundo(e))
    if (!union) return
    const [nuevo, id] = cablear(partido, p.cableando.desde, { componente: union, borne: '1' }, p.cableando.puntos)
    p.cambiar(nuevo, true)
    if (id) p.setSeleccion({ tipo: 'cable', id })
    p.setCableando(null)
  }

  /** Doble toque sobre un cable: pone un punto de unión y empieza una derivación desde ahí. */
  const derivar = (e: ME, cableId: string) => {
    if (!p.editable || p.cableando) return
    const [partido, union] = dividirCable(esquema, cableId, aMundo(e))
    if (!union) return
    p.cambiar(partido, true)
    p.setSeleccion(null)
    p.setCableando({ desde: { componente: union, borne: '1' }, puntos: [] })
  }

  return (
    <svg
      ref={svg}
      className={`lienzo ${p.cableando ? 'cableando' : ''}`}
      onPointerDownCapture={alApoyar}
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
          const d = ruta(vertices(a, w.puntos ?? [], b))
          return (
            <g
              key={w.id}
              className={`cable ${elegido ? 'elegido' : ''}`}
              onPointerDown={(e) => tocarCable(e, w.id)}
              onDoubleClick={(e) => derivar(e, w.id)}
            >
              <path d={d} className="toque" />
              <path d={d} />
              {elegido &&
                p.editable &&
                (w.puntos ?? []).map((q, i) => (
                  <rect
                    key={i}
                    x={q.x - 4}
                    y={q.y - 4}
                    width={8}
                    height={8}
                    className="quiebre"
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      empezar(e, { tipo: 'quiebre', cable: w.id, i, movio: false })
                    }}
                  />
                ))}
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
          if (def.forma === 'union') {
            const q = bornes[0].p
            const punto = { componente: c.id, borne: '1' }
            return (
              <g key={c.id} className={`componente union ${elegido ? 'elegido' : ''}`}>
                <circle cx={q.x} cy={q.y} r={4} className={`borne ${unidos.has(`${c.id}:1`) ? 'conectado' : 'suelto'}`} />
                <circle
                  cx={q.x}
                  cy={q.y}
                  r={radioToque}
                  className="toque-borne"
                  onPointerDown={(e) => {
                    if (!p.editable) return
                    if (p.cableando) return tocarBorne(e, punto)
                    e.stopPropagation()
                    p.setSeleccion({ tipo: 'componente', id: c.id })
                    const m = aMundo(e)
                    empezar(e, { tipo: 'mover', id: c.id, dx: m.x - c.x, dy: m.y - c.y, movio: false, union: punto })
                  }}
                >
                  <title>Punto de unión: arrastralo para moverlo o tocalo para sacar un cable</title>
                </circle>
              </g>
            )
          }
          return (
            <g key={c.id} className={`componente ${elegido ? 'elegido' : ''}`}>
              <g
                transform={`translate(${c.x} ${c.y}) rotate(${c.rotacion ?? 0})`}
                onPointerDown={(e) => tomar(e, c.id, c.x, c.y)}
              >
                <rect className="toque" x={k.x * G} y={k.y * G} width={k.w * G} height={Math.max(k.h, 1) * G} />
                <Dibujo def={def} />
              </g>
              <text x={izq - 4} y={medio + 4} textAnchor="end" className="designacion" onPointerDown={(e) => tomar(e, c.id, c.x, c.y)}>
                {c.nombre}
              </text>
              {bornes.map(({ borne, p: q }) => {
                const conectado = unidos.has(`${c.id}:${borne}`)
                const vertical = Math.abs(centro.y - q.y) > 1
                const tx = vertical ? q.x + 5 : q.x + (centro.x > q.x ? 4 : -4)
                const ty = vertical ? q.y + (centro.y > q.y ? 12 : -4) : q.y - 6
                const anchor = vertical ? 'start' : centro.x > q.x ? 'start' : 'end'
                const esOrigen = p.cableando?.desde.componente === c.id && p.cableando.desde.borne === borne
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
                      r={radioToque}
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

        {origen && cursor && p.cableando && (
          <path
            d={ruta(vertices(origen, p.cableando.puntos, { x: ajustar(cursor.x), y: ajustar(cursor.y) }))}
            className="cable provisorio"
          />
        )}
      </g>
    </svg>
  )
}
