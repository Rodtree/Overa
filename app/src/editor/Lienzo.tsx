import { useEffect, useRef, useState, type MouseEvent as ME, type PointerEvent as PE } from 'react'
import type { Esquema, PuntoConexion, TipoComponente } from '../motor-pkg/motor.js'
import type { Sim } from '../useSimulacion'
import { Dibujo } from './Dibujo'
import { reacomodar } from './rutear'
import { ESCALA_MAX, ESCALA_MIN, type Vista } from './vista'
import { accionAlTocar, clasePotencial } from './vivo'
import { sensorMedido } from './variables'
import {
  cablear,
  conectados,
  dentroDe,
  dividirCable,
  mover,
  moverGrupo,
  moverQuiebre,
  moverTramo,
  posicionBorne,
  posicionesBornes,
  referencias,
  ruta,
  tramoCercano,
  vertices,
} from './estado'
import { comoGrupo, seleccionDe, type Seleccion } from './seleccion'
import { estiloColor } from './colores'
import { G, ajustar, caja, girar, simbolo, type Punto } from './simbolos'

/** Cable a medio hacer: desde qué borne sale y por qué quiebres pasa. */
export type Cableado = { desde: PuntoConexion; puntos: Punto[] } | null

export type { Seleccion, Vista }

const alternar = (lista: string[], id: string) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id])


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
  /** Simulación en marcha: colorea los cables, dibuja el estado de cada aparato y deja accionarlos tocándolos. */
  vivo?: Sim
  /** Componentes que se marcan en rojo (bornes dibujados dos veces). */
  marcados?: Set<string>
}

type Arrastre =
  | { tipo: 'mover'; id: string; dx: number; dy: number; movio: boolean; union?: PuntoConexion; cx?: number; cy?: number }
  | { tipo: 'quiebre'; cable: string; i: number; movio: boolean }
  | { tipo: 'tramo'; cable: string; i: number; base: Esquema; ref: Punto; m0: Punto; cx: number; cy: number; ultimo: Punto | null; movio: boolean }
  | { tipo: 'pinza'; d0: number; m0: Punto; v0: Vista }
  | { tipo: 'grupo'; ids: string[]; x0: number; y0: number; base: Esquema; movio: boolean; cx?: number; cy?: number }
  | { tipo: 'caja'; x0: number; y0: number; cx: number; cy: number; sumar: boolean; movio: boolean }
  | { tipo: 'desplazar'; x0: number; y0: number; ox: number; oy: number; movio: boolean; borne?: PuntoConexion }

export function Lienzo(p: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const arrastre = useRef<Arrastre | null>(null)
  const [cursor, setCursor] = useState<Punto | null>(null)
  // Rectángulo de selección mientras se arrastra (en coordenadas del lienzo).
  const [rect, setRect] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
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
    // Con el mouse, el botón izquierdo dibuja y selecciona; la rueda o el derecho apretados desplazan el lienzo.
    if (e.pointerType === 'mouse' && e.button !== 0) {
      e.stopPropagation()
      if (e.button === 1 || e.button === 2) {
        e.preventDefault()
        empezar(e, { tipo: 'desplazar', x0: e.clientX, y0: e.clientY, ox: vista.ox, oy: vista.oy, movio: false })
      }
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

  /** Con el dedo, un toque siempre se corre un poco: hasta pasar este umbral (px en pantalla) no cuenta como arrastre. */
  const umbral = (e: PE) => (e.pointerType === 'mouse' ? 3 : 10)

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
    if (a.tipo === 'caja') {
      if (Math.abs(e.clientX - a.cx) + Math.abs(e.clientY - a.cy) > umbral(e)) a.movio = true
      if (a.movio) setRect({ x0: a.x0, y0: a.y0, x1: m.x, y1: m.y })
      return
    }
    if (a.tipo === 'grupo') {
      if (!a.movio && a.cx !== undefined && Math.hypot(e.clientX - a.cx, e.clientY - (a.cy ?? 0)) < umbral(e)) return
      const dx = ajustar(m.x - a.x0)
      const dy = ajustar(m.y - a.y0)
      p.cambiar(reacomodar(moverGrupo(a.base, a.ids, dx, dy), a.ids), !a.movio)
      if (dx || dy) a.movio = true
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
      if (Math.abs(dx) + Math.abs(dy) > umbral(e)) a.movio = true
      if (a.movio) p.setVista({ ...vista, ox: a.ox + dx, oy: a.oy + dy })
      return
    }
    if (a.tipo === 'tramo') {
      // Un toque con el dedo siempre se mueve un poquito: hasta que no se arrastra de verdad, no se corre nada.
      if (!a.movio && Math.hypot(e.clientX - a.cx, e.clientY - a.cy) < 8) return
      // Se corre lo mismo que el dedo (no salta adonde está el dedo).
      const q = { x: a.ref.x + ajustar(m.x - a.m0.x), y: a.ref.y + ajustar(m.y - a.m0.y) }
      if (a.ultimo && a.ultimo.x === q.x && a.ultimo.y === q.y) return
      a.ultimo = q
      const nuevo = moverTramo(a.base, a.cable, a.i, q)
      if (nuevo === a.base && !a.movio) return
      p.cambiar(nuevo, !a.movio)
      a.movio = true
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
    if (!a.movio && a.cx !== undefined && Math.hypot(e.clientX - a.cx, e.clientY - (a.cy ?? 0)) < umbral(e)) return
    const x = ajustar(m.x - a.dx)
    const y = ajustar(m.y - a.dy)
    if (x === comp.x && y === comp.y) return
    p.cambiar(reacomodar(mover(esquema, a.id, x, y), [a.id]), !a.movio)
    a.movio = true
  }

  const alSoltar = (e: PE) => {
    punteros.current.delete(e.pointerId)
    const a = arrastre.current
    if (a?.tipo === 'pinza') {
      // Al levantar un dedo termina la pinza; no se toma como toque.
      if (punteros.current.size < 2) arrastre.current = null
      // Si quedan dos o más (se levantó un tercero), la pinza sigue con la referencia al día: sin saltos.
      else {
        const { d, m } = pinza()
        arrastre.current = { tipo: 'pinza', d0: d, m0: m, v0: vista }
      }
      return
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return
    arrastre.current = null
    if (a?.tipo === 'caja' && a.movio) {
      // Rectángulo: elige lo que quedó adentro (con Shift, lo suma a lo que ya estaba elegido).
      const m = aMundo(e)
      const nuevo = dentroDe(esquema, { x0: a.x0, y0: a.y0, x1: m.x, y1: m.y })
      const previo = a.sumar ? comoGrupo(p.seleccion) : { componentes: [], cables: [] }
      p.setSeleccion(
        seleccionDe({
          componentes: [...new Set([...previo.componentes, ...nuevo.componentes])],
          cables: [...new Set([...previo.cables, ...nuevo.cables])],
        }),
      )
      setRect(null)
      return
    }
    setRect(null)
    if ((a?.tipo === 'desplazar' || a?.tipo === 'caja') && !a.movio) {
      // Tocar el fondo mientras se cablea deja un quiebre; si no, deselecciona.
      if (p.cableando && a.tipo === 'desplazar' && a.borne) terminarEn(a.borne)
      else if (!p.cableando && a.tipo === 'desplazar' && a.borne) p.setCableando({ desde: a.borne, puntos: [] })
      else if (p.cableando) {
        const m = aMundo(e)
        p.setCableando({ ...p.cableando, puntos: [...p.cableando.puntos, { x: ajustar(m.x), y: ajustar(m.y) }] })
      } else p.setSeleccion(null)
    }
    // Tocar un punto de unión sin arrastrarlo empieza un cable desde ahí.
    if (a?.tipo === 'mover' && a.union && !a.movio) p.setCableando({ desde: a.union, puntos: [] })
  }

  /** Con el dedo se anota dónde se apoyó, para no mover nada hasta que se arrastre de verdad. */
  const apoyo = (e: PE) => (e.pointerType === 'mouse' ? {} : { cx: e.clientX, cy: e.clientY })

  /** Tocar un componente (o su designación): se elige y se puede arrastrar. */
  const tomar = (e: PE, id: string, x: number, y: number) => {
    if (!p.editable || p.cableando) return
    e.stopPropagation()
    const g = comoGrupo(p.seleccion)
    // Shift + clic: suma o saca el componente de la selección.
    if (e.shiftKey) {
      p.setSeleccion(seleccionDe({ ...g, componentes: alternar(g.componentes, id) }))
      return
    }
    const m = aMundo(e)
    // Si ya era parte de una selección de varios, se arrastra todo el grupo.
    if (p.seleccion?.tipo === 'grupo' && g.componentes.includes(id)) {
      empezar(e, { tipo: 'grupo', ids: g.componentes, x0: m.x, y0: m.y, base: esquema, movio: false, ...apoyo(e) })
      return
    }
    p.setSeleccion({ tipo: 'componente', id })
    empezar(e, { tipo: 'mover', id, dx: m.x - x, dy: m.y - y, movio: false, ...apoyo(e) })
  }

  const elegido = (tipo: 'componente' | 'cable', id: string) => {
    const g = comoGrupo(p.seleccion)
    return (tipo === 'componente' ? g.componentes : g.cables).includes(id)
  }

  const tocarBorne = (e: PE, punto: PuntoConexion) => {
    if (!p.editable) return
    e.stopPropagation()
    if (!p.cableando) {
      p.setCableando({ desde: punto, puntos: [] })
      setCursor(posicionBorne(esquema, punto) ?? null)
      return
    }
    terminarEn(punto)
  }

  /** Termina el cable a medio hacer en un borne (si es el mismo del que salió, lo descarta). */
  const terminarEn = (punto: PuntoConexion) => {
    if (!p.cableando) return
    const [nuevo, id] = cablear(esquema, p.cableando.desde, punto, p.cableando.puntos)
    if (id) {
      p.cambiar(nuevo, true)
      p.setSeleccion({ tipo: 'cable', id })
    }
    p.setCableando(null)
  }

  /**
   * Apoyar sobre un borne. Con el mouse actúa al instante. Con el dedo se espera a levantarlo: un toque corto
   * empieza o termina el cable, y arrastrar mueve el componente o desplaza el dibujo (no cablea sin querer).
   */
  const apoyarBorne = (e: PE, punto: PuntoConexion, comp?: { id: string; x: number; y: number }) => {
    if (e.pointerType === 'mouse') return tocarBorne(e, punto)
    if (!p.editable) return
    e.stopPropagation()
    if (p.cableando || !comp) {
      empezar(e, { tipo: 'desplazar', x0: e.clientX, y0: e.clientY, ox: vista.ox, oy: vista.oy, movio: false, borne: punto })
      return
    }
    tomar(e, comp.id, comp.x, comp.y)
    const a = arrastre.current
    if (a?.tipo === 'mover') a.union = punto
  }

  const unidos = conectados(esquema)
  const estado = p.vivo?.estado
  const potencialDe = new Map((estado?.cables ?? []).map((w) => [w.id, w.potenciales as string[]]))
  const dispositivoDe = new Map((estado?.dispositivos ?? []).map((d) => [d.nombre, d]))

  /** Tocar un aparato con la simulación en marcha: lo acciona. */
  const accionarAlTocar = (e: PE, nombre: string, tipo: TipoComponente, porVariable: boolean) => {
    const d = dispositivoDe.get(nombre)
    const vivo = p.vivo
    if (!d || !vivo) return
    // Algunos aparatos tienen una parte propia que se toca aparte (el botón de prueba del diferencial).
    const parte = (e.target as Element).closest?.('[data-parte]')?.getAttribute('data-parte') ?? undefined
    const acc = accionAlTocar(tipo, d, parte, porVariable)
    if (!acc) return
    e.stopPropagation()
    vivo.accionar({ tipo: acc.tocar, nombre })
    if (acc.soltar) {
      // Se suelta al levantar ESE dedo (otro dedo haciendo zoom no lo suelta) o si la ventana pierde el foco.
      const tipoSoltar = acc.soltar
      const dedo = e.pointerId
      const alLevantar = (ev: PointerEvent) => {
        if (ev.pointerId === dedo) fin()
      }
      const alOcultar = () => {
        if (document.visibilityState === 'hidden') fin()
      }
      const fin = () => {
        vivo.accionar({ tipo: tipoSoltar, nombre })
        window.removeEventListener('pointerup', alLevantar, true)
        window.removeEventListener('pointercancel', alLevantar, true)
        window.removeEventListener('blur', fin)
        document.removeEventListener('visibilitychange', alOcultar)
      }
      // En fase de captura, para que ningún otro manejador lo frene antes.
      window.addEventListener('pointerup', alLevantar, true)
      window.addEventListener('pointercancel', alLevantar, true)
      window.addEventListener('blur', fin)
      document.addEventListener('visibilitychange', alOcultar)
    }
  }
  // Área de toque de los bornes: no menos de ~10 px en pantalla aunque se aleje el zoom.
  const radioToque = Math.min(18, Math.max(9, 12 / vista.escala))
  const origen = p.cableando && posicionBorne(esquema, p.cableando.desde)

  /** Toque sobre un cable: si se está cableando, termina ahí con un punto de unión. */
  const tocarCable = (e: PE, cableId: string) => {
    if (!p.editable) return
    e.stopPropagation()
    if (!p.cableando) {
      if (e.shiftKey) {
        const g = comoGrupo(p.seleccion)
        p.setSeleccion(seleccionDe({ ...g, cables: alternar(g.cables, cableId) }))
      } else {
        const yaElegido = p.seleccion?.tipo === 'cable' && p.seleccion.id === cableId
        p.setSeleccion({ tipo: 'cable', id: cableId })
        // Arrastrar un tramo del cable ya elegido lo corre en paralelo, sin tocar los demás (como en CADe_SIMU
        // o draw.io). El primer toque solo lo elige: así, al desplazar el dibujo con el dedo, no se mueven cables.
        const w = esquema.cables.find((c) => c.id === cableId)
        const a = w && posicionBorne(esquema, w.desde)
        const b = w && posicionBorne(esquema, w.hasta)
        if (yaElegido && w && a && b) {
          const m0 = aMundo(e)
          const vs = vertices(a, w.puntos ?? [], b)
          const i = tramoCercano(vs, m0)
          empezar(e, { tipo: 'tramo', cable: cableId, i, base: esquema, ref: vs[i], m0, cx: e.clientX, cy: e.clientY, ultimo: null, movio: false })
        }
      }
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
      onPointerDown={(e) => {
        // Con el mouse, arrastrar el fondo dibuja un rectángulo de selección; con el dedo, desplaza.
        if (e.pointerType === 'mouse' && p.editable) {
          const m = aMundo(e)
          empezar(e, { tipo: 'caja', x0: m.x, y0: m.y, cx: e.clientX, cy: e.clientY, sumar: e.shiftKey, movio: false })
        } else empezar(e, { tipo: 'desplazar', x0: e.clientX, y0: e.clientY, ox: vista.ox, oy: vista.oy, movio: false })
      }}
      onContextMenu={(e) => e.preventDefault()}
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
          const esElegido = elegido('cable', w.id)
          const d = ruta(vertices(a, w.puntos ?? [], b))
          return (
            <g
              key={w.id}
              className={`cable ${esElegido ? 'elegido' : ''} ${clasePotencial(potencialDe.get(w.id))}`}
              onPointerDown={(e) => tocarCable(e, w.id)}
              onDoubleClick={(e) => derivar(e, w.id)}
            >
              <path d={d} className="toque" />
              {p.vivo && potencialDe.get(w.id)?.length ? (
                <>
                  <path d={d} className="brillo b3" />
                  <path d={d} className="brillo b2" />
                  <path d={d} className="brillo b1" />
                </>
              ) : null}
              <path d={d} />
              {p.vivo && <path d={d} className="franja" />}
              {esElegido &&
                p.seleccion?.tipo === 'cable' &&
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
          const esElegido = elegido('componente', c.id)
          const k = caja(def)
          const bornes = posicionesBornes(c)
          // Caja girada, para ubicar la designación a la izquierda.
          const esquinas = [
            girar({ x: k.x, y: k.y }, c.rotacion ?? 0),
            girar({ x: k.x + k.w, y: k.y + k.h }, c.rotacion ?? 0),
          ]
          const izq = c.x + Math.min(...esquinas.map((q) => q.x)) * G
          const abajo = c.y + Math.max(...esquinas.map((q) => q.y)) * G
          const refs = referencias(esquema, c.id)
          const medio = c.y + ((esquinas[0].y + esquinas[1].y) / 2) * G
          const centro = {
            x: bornes.reduce((s, b) => s + b.p.x, 0) / bornes.length,
            y: bornes.reduce((s, b) => s + b.p.y, 0) / bornes.length,
          }
          const dispositivo = p.vivo ? dispositivoDe.get(c.nombre) : undefined
          const manual = dispositivo && accionAlTocar(c.tipo, dispositivo, undefined, sensorMedido(c.parametros))
          if (def.forma === 'union') {
            const q = bornes[0].p
            const punto = { componente: c.id, borne: '1' }
            return (
              <g key={c.id} style={estiloColor(c.parametros?.colorDibujo)} className={`componente union ${esElegido ? 'elegido' : ''}`}>
                <circle cx={q.x} cy={q.y} r={4} className={`borne ${unidos.has(`${c.id}:1`) ? 'conectado' : 'suelto'}`} />
                <circle
                  cx={q.x}
                  cy={q.y}
                  r={radioToque}
                  className="toque-borne"
                  onPointerDown={(e) => {
                    if (!p.editable) return
                    if (p.cableando) return apoyarBorne(e, punto)
                    if (e.shiftKey || (p.seleccion?.tipo === 'grupo' && elegido('componente', c.id))) return tomar(e, c.id, c.x, c.y)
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
            <g
              key={c.id}
              style={estiloColor(c.parametros?.colorDibujo)}
              className={`componente ${esElegido ? 'elegido' : ''} ${manual ? 'manual' : ''} ${dispositivo?.disparado ? 'disparado' : ''} ${p.marcados?.has(c.id) ? 'repetido' : ''}`}
            >
              <g
                transform={`translate(${c.x} ${c.y}) rotate(${c.rotacion ?? 0})`}
                onPointerDown={(e) => (p.vivo ? accionarAlTocar(e, c.nombre, c.tipo, sensorMedido(c.parametros)) : tomar(e, c.id, c.x, c.y))}
              >
                <rect className="toque" x={k.x * G} y={k.y * G} width={k.w * G} height={Math.max(k.h, 1) * G} />
                {/* Debajo, el mismo dibujo con trazo grueso del color del fondo: tapa los cables que pasan por detrás. */}
                <g className="halo" aria-hidden="true">
                  <Dibujo def={def} color={c.parametros?.color} estado={dispositivo} rpm={c.parametros?.rpm} numero={Number(c.bornes?.[0]?.[0])} />
                </g>
                <Dibujo def={def} color={c.parametros?.color} estado={dispositivo} rpm={c.parametros?.rpm} numero={Number(c.bornes?.[0]?.[0])} />
                {manual && <title>{`Tocá para accionar ${c.nombre}`}</title>}
              </g>
              <text x={izq - 4} y={medio + 4} textAnchor="end" className="designacion" onPointerDown={(e) => tomar(e, c.id, c.x, c.y)}>
                {c.nombre}
              </text>
              {refs.length > 0 && (
                <text x={centro.x + 6} y={abajo + 16} className="referencia">
                  {refs.map((r, i) => (
                    <tspan key={r} x={centro.x + 6} dy={i ? 12 : 0}>
                      {r}
                    </tspan>
                  ))}
                </text>
              )}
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
                      onPointerDown={(e) => apoyarBorne(e, { componente: c.id, borne }, { id: c.id, x: c.x, y: c.y })}
                    >
                      <title>{`${c.nombre}:${borne}`}</title>
                    </circle>
                  </g>
                )
              })}
            </g>
          )
        })}

        {rect && (
          <rect
            className="seleccion"
            x={Math.min(rect.x0, rect.x1)}
            y={Math.min(rect.y0, rect.y1)}
            width={Math.abs(rect.x1 - rect.x0)}
            height={Math.abs(rect.y1 - rect.y0)}
          />
        )}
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
