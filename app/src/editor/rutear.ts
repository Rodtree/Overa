// Recorrido automático de cables: ortogonal, por la grilla, sin pasar por encima de los símbolos y evitando
// correr encima de otros cables (dos cables superpuestos parecerían unidos).
import type { Componente, Esquema, PuntoConexion } from '../motor-pkg/motor.js'
import { cajaEnLienzo, posicionBorne, posicionesBornes, vertices } from './estado'
import { G, simbolo, type Punto } from './simbolos'

type Dir = 0 | 1 | 2 | 3 // arriba, derecha, abajo, izquierda
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]

const COSTO_PASO = 1
const COSTO_GIRO = 4
const COSTO_ENCIMA = 40 // correr sobre otro cable
const COSTO_CRUCE = 2 // cruzar otro cable
const MARGEN = 12 // cuadros alrededor de los extremos donde se busca
const MAX_NODOS = 60000

/** Caja de un componente en cuadros de grilla. */
function cajaEnCuadros(c: Componente) {
  const k = cajaEnLienzo(c)
  return { x0: k.x0 / G, y0: k.y0 / G, x1: k.x1 / G, y1: k.y1 / G }
}

/** Hacia dónde sale el cable de un borne: hacia afuera del símbolo. Null si da igual (punto de unión). */
function salida(c: Componente, borne: string): Dir | null {
  if (simbolo(c.simbolo)?.forma === 'union') return null
  const p = posicionesBornes(c).find((b) => b.borne === borne)?.p
  if (!p) return null
  const k = cajaEnCuadros(c)
  const x = p.x / G
  const y = p.y / G
  if (y <= k.y0) return 0
  if (y >= k.y1) return 2
  return x <= (k.x0 + k.x1) / 2 ? 3 : 1
}

const clavePunto = (x: number, y: number) => `${x},${y}`
const claveTramo = (x: number, y: number, d: Dir) => (d === 0 ? `${x},${y - 1}|v` : d === 2 ? `${x},${y}|v` : d === 3 ? `${x - 1},${y}|h` : `${x},${y}|h`)

/** Tramos de grilla que ya ocupan los cables (salvo los indicados) y los puntos donde esos cables doblan o terminan. */
function tramosOcupados(esq: Esquema, salvo: Set<string>) {
  const tramos = new Set<string>()
  const esquinas = new Set<string>()
  for (const w of esq.cables) {
    if (salvo.has(w.id)) continue
    const a = posicionBorne(esq, w.desde)
    const b = posicionBorne(esq, w.hasta)
    if (!a || !b) continue
    const vs = vertices(a, w.puntos ?? [], b)
    for (const v of vs) esquinas.add(clavePunto(v.x / G, v.y / G))
    for (let i = 1; i < vs.length; i++) {
      const x0 = vs[i - 1].x / G
      const y0 = vs[i - 1].y / G
      const x1 = vs[i].x / G
      const y1 = vs[i].y / G
      if (x0 === x1) for (let y = Math.min(y0, y1); y < Math.max(y0, y1); y++) tramos.add(`${x0},${y}|v`)
      else if (y0 === y1) for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) tramos.add(`${x},${y0}|h`)
    }
  }
  return { tramos, esquinas }
}

/** Cola de prioridad mínima (montículo binario). */
class Cola<T> {
  private datos: { p: number; v: T }[] = []
  get vacia() {
    return !this.datos.length
  }
  poner(p: number, v: T) {
    const d = this.datos
    d.push({ p, v })
    let i = d.length - 1
    while (i > 0) {
      const j = (i - 1) >> 1
      if (d[j].p <= d[i].p) break
      ;[d[i], d[j]] = [d[j], d[i]]
      i = j
    }
  }
  sacar(): T {
    const d = this.datos
    const top = d[0].v
    const fin = d.pop()!
    if (d.length) {
      d[0] = fin
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < d.length && d[l].p < d[m].p) m = l
        if (r < d.length && d[r].p < d[m].p) m = r
        if (m === i) break
        ;[d[i], d[m]] = [d[m], d[i]]
        i = m
      }
    }
    return top
  }
}

/**
 * Recorrido de un cable entre dos bornes, como lista de quiebres (en píxeles) para `Cable.puntos`.
 * Devuelve null si no encuentra camino (se deja el recorrido que tenía).
 */
export function rutear(esq: Esquema, desde: PuntoConexion, hasta: PuntoConexion, salvoCables: Set<string> = new Set()): Punto[] | null {
  // Primero, como el agua y el aceite: sin correr encima de otro cable ni doblar o pasar por donde otro dobla
  // (se vería como una unión). Si así no hay camino, se acepta pisar otro cable, pagando caro.
  return buscar(esq, desde, hasta, salvoCables, true) ?? buscar(esq, desde, hasta, salvoCables, false)
}

function buscar(esq: Esquema, desde: PuntoConexion, hasta: PuntoConexion, salvoCables: Set<string>, estricto: boolean): Punto[] | null {
  const ca = esq.componentes.find((c) => c.id === desde.componente)
  const cb = esq.componentes.find((c) => c.id === hasta.componente)
  const pa = posicionBorne(esq, desde)
  const pb = posicionBorne(esq, hasta)
  if (!ca || !cb || !pa || !pb) return null
  const ax = pa.x / G
  const ay = pa.y / G
  const bx = pb.x / G
  const by = pb.y / G
  if (![ax, ay, bx, by].every(Number.isInteger)) return null
  const da = salida(ca, desde.borne)
  const db = salida(cb, hasta.borne)

  // Puntos tapados por un símbolo: el interior de su caja (los bornes quedan en el borde, libres).
  const bloqueado = new Set<string>()
  const xmin = Math.min(ax, bx) - MARGEN
  const xmax = Math.max(ax, bx) + MARGEN
  const ymin = Math.min(ay, by) - MARGEN
  const ymax = Math.max(ay, by) + MARGEN
  for (const c of esq.componentes) {
    if (simbolo(c.simbolo)?.forma === 'union') continue
    const k = cajaEnCuadros(c)
    if (k.x1 < xmin || k.x0 > xmax || k.y1 < ymin || k.y0 > ymax) continue
    for (let x = Math.floor(k.x0) + 1; x < k.x1; x++) for (let y = Math.floor(k.y0) + 1; y < k.y1; y++) bloqueado.add(clavePunto(x, y))
  }
  // Los bornes de otros componentes tampoco se pisan (parecería que el cable se conecta ahí). El cuadro de
  // afuera de cada borne ajeno queda libre en modo estricto: por ahí tiene que entrar su propio cable.
  const antesala = new Set<string>()
  for (const c of esq.componentes) {
    for (const b of posicionesBornes(c)) {
      const propio = (c.id === ca.id && b.borne === desde.borne) || (c.id === cb.id && b.borne === hasta.borne)
      if (propio) continue
      if (c.id !== ca.id && c.id !== cb.id) bloqueado.add(clavePunto(b.p.x / G, b.p.y / G))
      const s = salida(c, b.borne)
      if (s !== null) antesala.add(clavePunto(b.p.x / G + DX[s], b.p.y / G + DY[s]))
    }
  }
  const ocupados = tramosOcupados(esq, salvoCables).tramos
  const puntosOcupados = new Set([...ocupados].map((t) => t.split('|')[0]))
  // Para doblar y pasar por esquinas no cuentan los cables que salen de los mismos bornes (son el mismo nodo).
  const mismoBorne = (p: PuntoConexion) => (p.componente === desde.componente && p.borne === desde.borne) || (p.componente === hasta.componente && p.borne === hasta.borne)
  const otros = new Set([...salvoCables, ...esq.cables.filter((w) => mismoBorne(w.desde) || mismoBorne(w.hasta)).map((w) => w.id)])
  const ajenos = tramosOcupados(esq, otros)
  const puntosAjenos = new Set([...ajenos.tramos].map((t) => t.split('|')[0]))
  const esquinasAjenas = ajenos.esquinas

  // Se arranca y se llega un cuadro afuera de cada borne, en la dirección de salida.
  const ini = da === null ? { x: ax, y: ay } : { x: ax + DX[da], y: ay + DY[da] }
  const fin = db === null ? { x: bx, y: by } : { x: bx + DX[db], y: by + DY[db] }
  if (bloqueado.has(clavePunto(ini.x, ini.y)) || bloqueado.has(clavePunto(fin.x, fin.y))) return null
  const my = (ay + by) / 2

  const h = (x: number, y: number) => Math.abs(x - fin.x) + Math.abs(y - fin.y)
  const costo = new Map<string, number>()
  const previo = new Map<string, string>()
  const cola = new Cola<[number, number, Dir]>()
  const dirInicial: Dir[] = da === null ? [0, 1, 2, 3] : [da]
  for (const d of dirInicial) {
    const k = `${ini.x},${ini.y},${d}`
    costo.set(k, 0)
    cola.poner(h(ini.x, ini.y), [ini.x, ini.y, d])
  }
  let llegada: string | null = null
  let nodos = 0
  while (!cola.vacia && nodos++ < MAX_NODOS) {
    const [x, y, d] = cola.sacar()
    const k = `${x},${y},${d}`
    const g = costo.get(k)!
    if (x === fin.x && y === fin.y) {
      // Al llegar al cuadro de afuera del borne, el último tramo entra derecho al borne
      // (sin dar media vuelta: si viene alejándose del borne, sigue buscando).
      // En modo estricto, tampoco se dobla para entrar al borne justo donde pasa otro cable.
      const doblaAlEntrar = db !== null && d !== (db + 2) % 4
      if ((db === null || d !== db) && !(estricto && doblaAlEntrar && puntosAjenos.has(clavePunto(x, y)))) {
        llegada = k
        break
      }
    }
    for (const nd of [0, 1, 2, 3] as Dir[]) {
      if (nd === (d + 2) % 4) continue
      const nx = x + DX[nd]
      const ny = y + DY[nd]
      if (nx < xmin || nx > xmax || ny < ymin || ny > ymax) continue
      if (bloqueado.has(clavePunto(nx, ny)) && !(nx === fin.x && ny === fin.y)) continue
      const encima = ocupados.has(claveTramo(x, y, nd))
      if (estricto) {
        if (encima) continue
        // Doblar sobre otro cable, o pasar por el punto donde otro dobla, parecería una unión.
        if (nd !== d && puntosAjenos.has(clavePunto(x, y))) continue
        if (esquinasAjenas.has(clavePunto(nx, ny))) continue
        if (antesala.has(clavePunto(nx, ny)) && !(nx === fin.x && ny === fin.y)) continue
      }
      let c = g + COSTO_PASO + (nd !== d ? COSTO_GIRO : 0)
      if (encima) c += COSTO_ENCIMA
      else if (puntosOcupados.has(clavePunto(nx, ny))) c += COSTO_CRUCE
      // Desempate: los tramos horizontales, cerca de la mitad entre los dos bornes.
      if (nd === 1 || nd === 3) c += Math.abs(ny - my) * 0.01
      const nk = `${nx},${ny},${nd}`
      if (c < (costo.get(nk) ?? Infinity)) {
        costo.set(nk, c)
        previo.set(nk, k)
        cola.poner(c + h(nx, ny), [nx, ny, nd])
      }
    }
  }
  if (!llegada) return null

  // Camino completo: borne a → … → borne b, y nos quedamos con las esquinas.
  const camino: Punto[] = []
  for (let k: string | undefined = llegada; k; k = previo.get(k)) {
    const [x, y] = k.split(',').map(Number)
    camino.unshift({ x, y })
  }
  const todo = [{ x: ax, y: ay }, ...camino, { x: bx, y: by }].filter(
    (p, i, arr) => i === 0 || p.x !== arr[i - 1].x || p.y !== arr[i - 1].y,
  )
  const esquinas: Punto[] = []
  for (let i = 1; i < todo.length - 1; i++) {
    const p = todo[i - 1]
    const q = todo[i]
    const r = todo[i + 1]
    const recto = (p.x === q.x && q.x === r.x) || (p.y === q.y && q.y === r.y)
    if (!recto) esquinas.push({ x: q.x * G, y: q.y * G })
  }
  return esquinas
}

/** ¿El recorrido actual del cable pasa por dentro de alguna de estas cajas (en píxeles)? */
function pisaCajas(esq: Esquema, w: Esquema['cables'][number], cajas: ReturnType<typeof cajaEnLienzo>[]) {
  const a = posicionBorne(esq, w.desde)
  const b = posicionBorne(esq, w.hasta)
  if (!a || !b) return false
  const vs = vertices(a, w.puntos ?? [], b)
  for (let i = 1; i < vs.length; i++) {
    const p = vs[i - 1]
    const q = vs[i]
    for (const k of cajas) {
      if (p.x === q.x) {
        if (p.x > k.x0 && p.x < k.x1 && Math.max(p.y, q.y) > k.y0 && Math.min(p.y, q.y) < k.y1) return true
      } else if (p.y > k.y0 && p.y < k.y1 && Math.max(p.x, q.x) > k.x0 && Math.min(p.x, q.x) < k.x1) return true
    }
  }
  return false
}

/**
 * Después de mover componentes: vuelve a trazar los cables que llegan a ellos desde afuera y los que ahora
 * quedan pasando por encima de ellos. Los cables entre dos componentes movidos juntos no se tocan.
 */
export function reacomodar(esq: Esquema, ids: string[]): Esquema {
  const movidos = new Set(ids)
  const cajas = esq.componentes.filter((c) => movidos.has(c.id) && simbolo(c.simbolo)?.forma !== 'union').map(cajaEnLienzo)
  const afectados = esq.cables.filter((w) => {
    const a = movidos.has(w.desde.componente)
    const b = movidos.has(w.hasta.componente)
    if (a !== b) return true
    return !a && pisaCajas(esq, w, cajas)
  })
  if (!afectados.length) return esq
  let e = esq
  const pendientes = new Set(afectados.map((w) => w.id))
  for (const w of afectados) {
    // Mientras se trazan, los que todavía no se trazaron no cuentan como ocupados.
    const puntos = rutear(e, w.desde, w.hasta, pendientes)
    pendientes.delete(w.id)
    if (!puntos) continue
    e = { ...e, cables: e.cables.map((x) => (x.id === w.id ? { ...x, puntos } : x)) }
  }
  // Segunda pasada: los primeros se trazaron sin ver a los que venían después; si alguno quedó encima de
  // otro cable, se vuelve a trazar viendo a todos.
  for (const w of afectados) {
    const actual = e.cables.find((x) => x.id === w.id)!
    const propios = tramosOcupados({ ...e, cables: [actual] }, new Set()).tramos
    const ajenos = tramosOcupados(e, new Set([w.id])).tramos
    if (![...propios].some((t) => ajenos.has(t))) continue
    const puntos = rutear(e, w.desde, w.hasta, new Set([w.id]))
    if (puntos) e = { ...e, cables: e.cables.map((x) => (x.id === w.id ? { ...x, puntos } : x)) }
  }
  return e
}
