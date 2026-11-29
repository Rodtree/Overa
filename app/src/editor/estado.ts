// Operaciones del editor sobre el esquema. Son funciones puras: reciben un esquema
// y devuelven otro nuevo, así el deshacer es guardar los esquemas anteriores.
import type { Cable, Componente, Esquema, PuntoConexion } from '../motor-pkg/motor.js'
import { G, girar, simbolo, type DefSimbolo, type Punto } from './simbolos'

export const esquemaVacio = (): Esquema => ({ version: 1, titulo: 'Esquema nuevo', componentes: [], cables: [] })

const clave = (p: PuntoConexion) => `${p.componente}:${p.borne}`

/** Próximo id libre con ese prefijo: c1, c2… o w1, w2… */
function proximoId(ids: string[], prefijo: string) {
  let max = 0
  for (const id of ids) {
    const m = id.match(new RegExp(`^${prefijo}(\\d+)$`))
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `${prefijo}${max + 1}`
}

/** Próxima designación libre: KM1, KM2… La red se llama RED, y si hay otra, RED2. */
export function proximoNombre(esq: Esquema, prefijo: string) {
  let max = 0
  for (const c of esq.componentes) {
    if (prefijo === 'RED' && c.nombre === 'RED') max = Math.max(max, 1)
    const m = c.nombre.match(new RegExp(`^${prefijo}(\\d+)$`))
    if (m) max = Math.max(max, Number(m[1]))
  }
  if (prefijo === 'RED' && max === 0) return 'RED'
  return `${prefijo}${max + 1}`
}

/** Bornes que ya usan los símbolos de un aparato (todos los que comparten designación). */
function bornesUsados(esq: Esquema, nombre: string, salvo?: string) {
  return esq.componentes.filter((c) => c.nombre === nombre && c.id !== salvo).flatMap((c) => c.bornes ?? [])
}

/**
 * Numeración IEC 60947 del próximo contacto de un aparato.
 * Auxiliares: el primer dígito es el orden (13-14, 21-22, 33-34…).
 * Temporizados: 55-56 NC y 67-68 NA, y después siguen 7x, 8x…
 */
export function numerarContacto(def: DefSimbolo, usados: string[]): string[] {
  const temporizado = def.forma === 'temporizado_na' || def.forma === 'temporizado_nc'
  const nc = def.contacto === 'nc' || def.forma === 'temporizado_nc'
  if (!def.contacto && !temporizado) return def.bornes
  const segundos = temporizado ? '5678' : '1234'
  let max = temporizado ? (nc ? 4 : 5) : 0
  for (const b of usados) {
    if (b.length === 2 && segundos.includes(b[1]) && b[0] >= '1' && b[0] <= '9') max = Math.max(max, Number(b[0]))
  }
  return conNumero(def, Math.min(max + 1, 9))
}

/** Bornes de un contacto con el número de orden dado. */
export function conNumero(def: DefSimbolo, n: number): string[] {
  const temporizado = def.forma === 'temporizado_na' || def.forma === 'temporizado_nc'
  const nc = def.contacto === 'nc' || def.forma === 'temporizado_nc'
  const [a, b] = temporizado ? (nc ? [5, 6] : [7, 8]) : nc ? [1, 2] : [3, 4]
  return [`${n}${a}`, `${n}${b}`]
}

/** ¿El número de orden de este símbolo se puede cambiar a mano? */
export const esNumerable = (def: DefSimbolo | undefined) =>
  !!def && (!!def.contacto || def.forma === 'temporizado_na' || def.forma === 'temporizado_nc')

/** Designaciones de contactores y relés auxiliares, sin repetir, en orden de aparición. */
export const contactores = (esq: Esquema) => [
  ...new Set(esq.componentes.filter((c) => c.tipo === 'contactor' || c.tipo === 'rele_auxiliar').map((c) => c.nombre)),
]

/** Un enclavamiento nuevo vincula los dos últimos contactores dibujados. */
const ultimosContactores = (esq: Esquema) => contactores(esq).slice(-2)

/** Agrega un símbolo en (x, y) y devuelve el esquema nuevo y el id del componente. */
export function agregar(esq: Esquema, simboloId: string, x: number, y: number): [Esquema, string] {
  const def = simbolo(simboloId)
  if (!def) return [esq, '']
  const id = proximoId(
    esq.componentes.map((c) => c.id),
    'c',
  )
  // Un contacto o los polos toman la designación del último aparato de ese tipo.
  // Una bobina toma el nombre del último aparato de su tipo que todavía no tiene bobina (por ejemplo, si se
  // dibujaron primero los polos de KM1).
  const esBobina = (id?: string) => {
    const f = simbolo(id)?.forma
    return f === 'bobina' || f === 'bobina_temporizada'
  }
  const sinBobina = esBobina(def.id)
    ? esq.componentes.findLast(
        (c) => c.tipo === def.tipo && !esq.componentes.some((o) => o.nombre === c.nombre && esBobina(o.simbolo)),
      )
    : undefined
  const ultimo = def.enlaza ? esq.componentes.findLast((c) => c.tipo === def.tipo) : sinBobina
  const nombre = ultimo?.nombre ?? proximoNombre(esq, def.prefijo)
  const comp: Componente = {
    id,
    tipo: def.tipo,
    nombre,
    hoja: 1,
    x,
    y,
    rotacion: 0,
    parametros: def.tipo === 'enclavamiento_mecanico' ? { vincula: ultimosContactores(esq) } : {},
    simbolo: def.id,
    bornes: numerarContacto(def, bornesUsados(esq, nombre)),
  }
  return [{ ...esq, componentes: [...esq.componentes, comp] }, id]
}

const cambiar = (esq: Esquema, id: string, f: (c: Componente) => Componente): Esquema => ({
  ...esq,
  componentes: esq.componentes.map((c) => (c.id === id ? f(c) : c)),
})

export const mover = (esq: Esquema, id: string, x: number, y: number) => cambiar(esq, id, (c) => ({ ...c, x, y }))

export const rotar = (esq: Esquema, id: string) =>
  cambiar(esq, id, (c) => ({ ...c, rotacion: ((c.rotacion ?? 0) + 90) % 360 }))

/** Borra un componente y los cables que llegan a él. */
export function borrar(esq: Esquema, id: string): Esquema {
  return {
    ...esq,
    componentes: esq.componentes.filter((c) => c.id !== id),
    cables: esq.cables.filter((w) => w.desde.componente !== id && w.hasta.componente !== id),
  }
}

export const borrarCable = (esq: Esquema, id: string): Esquema => ({
  ...esq,
  cables: esq.cables.filter((w) => w.id !== id),
})

/** Cambia la designación de un símbolo. Si es un contacto, se renumera para no chocar con el aparato nuevo. */
export function renombrar(esq: Esquema, id: string, nombre: string): Esquema {
  const limpio = nombre.trim().toUpperCase()
  if (!limpio) return esq
  return cambiar(esq, id, (c) => {
    const def = simbolo(c.simbolo)
    const bornes = esNumerable(def) && c.nombre !== limpio ? numerarContacto(def!, bornesUsados(esq, limpio, id)) : c.bornes
    return { ...c, nombre: limpio, bornes }
  })
}

/** Cambia el número de orden de un contacto (el 1 de 13-14). Los cables siguen al borne. */
export function renumerar(esq: Esquema, id: string, n: number): Esquema {
  const comp = esq.componentes.find((c) => c.id === id)
  const def = simbolo(comp?.simbolo)
  if (!comp || !esNumerable(def) || !Number.isInteger(n) || n < 1 || n > 9) return esq
  const viejos = comp.bornes ?? []
  const nuevos = conNumero(def!, n)
  const traducir = (p: PuntoConexion) =>
    p.componente === id && viejos.includes(p.borne) ? { ...p, borne: nuevos[viejos.indexOf(p.borne)] } : p
  return {
    ...cambiar(esq, id, (c) => ({ ...c, bornes: nuevos })),
    cables: esq.cables.map((w) => ({ ...w, desde: traducir(w.desde), hasta: traducir(w.hasta) })),
  }
}

export const cambiarParametros = (esq: Esquema, id: string, parametros: Componente['parametros']) =>
  cambiar(esq, id, (c) => ({ ...c, parametros }))

/** Une dos bornes con un cable, pasando por los puntos de quiebre. No repite cables ni une un borne consigo mismo. */
export function cablear(esq: Esquema, a: PuntoConexion, b: PuntoConexion, puntos: Punto[] = []): [Esquema, string | null] {
  if (clave(a) === clave(b)) return [esq, null]
  const repetido = esq.cables.some(
    (w) => (clave(w.desde) === clave(a) && clave(w.hasta) === clave(b)) || (clave(w.desde) === clave(b) && clave(w.hasta) === clave(a)),
  )
  if (repetido) return [esq, null]
  const id = proximoId(
    esq.cables.map((w) => w.id),
    'w',
  )
  const cable: Cable = { id, desde: a, hasta: b, ...(puntos.length ? { puntos } : {}) }
  return [{ ...esq, cables: [...esq.cables, cable] }, id]
}

/** Mueve un punto de quiebre de un cable. */
export const moverQuiebre = (esq: Esquema, cableId: string, i: number, p: Punto): Esquema => ({
  ...esq,
  cables: esq.cables.map((w) => (w.id === cableId ? { ...w, puntos: (w.puntos ?? []).map((q, j) => (j === i ? p : q)) } : w)),
})

/** Saca los quiebres de un cable: vuelve al recorrido automático. */
export const enderezar = (esq: Esquema, cableId: string): Esquema => ({
  ...esq,
  cables: esq.cables.map((w) => (w.id === cableId ? { id: w.id, desde: w.desde, hasta: w.hasta } : w)),
})

/** Distancia de un punto a un segmento. */
function distancia(p: Punto, a: Punto, b: Punto) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Lleva un punto al segmento más cercano de una poligonal ortogonal. Devuelve el punto y el índice del segmento. */
function sobreRecorrido(vs: Punto[], p: Punto): [Punto, number] {
  let mejor = 0
  for (let i = 1; i < vs.length - 1; i++) if (distancia(p, vs[i], vs[i + 1]) < distancia(p, vs[mejor], vs[mejor + 1])) mejor = i
  const a = vs[mejor]
  const b = vs[mejor + 1]
  const q = a.x === b.x ? { x: a.x, y: ajustarG(p.y) } : { x: ajustarG(p.x), y: a.y }
  // Que no se salga del segmento.
  q.x = Math.min(Math.max(q.x, Math.min(a.x, b.x)), Math.max(a.x, b.x))
  q.y = Math.min(Math.max(q.y, Math.min(a.y, b.y)), Math.max(a.y, b.y))
  return [q, mejor]
}

const ajustarG = (v: number) => Math.round(v / G) * G

/**
 * Pone un punto de unión sobre un cable, en el lugar tocado, y lo parte en dos.
 * El dibujo no cambia: los quiebres de cada mitad quedan fijos.
 */
export function dividirCable(esq: Esquema, cableId: string, p: Punto): [Esquema, string | null] {
  const w = esq.cables.find((x) => x.id === cableId)
  const a = w && posicionBorne(esq, w.desde)
  const b = w && posicionBorne(esq, w.hasta)
  if (!w || !a || !b) return [esq, null]
  const vs = vertices(a, w.puntos ?? [], b)
  const [q, i] = sobreRecorrido(vs, p)
  const [conUnion, union] = agregar(esq, 'union', q.x, q.y)
  const u: PuntoConexion = { componente: union, borne: '1' }
  const primeros = vs.slice(1, i + 1).filter((v) => !(v.x === q.x && v.y === q.y))
  const ultimos = vs.slice(i + 1, -1).filter((v) => !(v.x === q.x && v.y === q.y))
  const resto = conUnion.cables.filter((x) => x.id !== cableId)
  const idNuevo = proximoId(
    esq.cables.map((x) => x.id),
    'w',
  )
  const mitad1: Cable = { id: w.id, desde: w.desde, hasta: u, ...(primeros.length ? { puntos: primeros } : {}) }
  const mitad2: Cable = { id: idNuevo, desde: u, hasta: w.hasta, ...(ultimos.length ? { puntos: ultimos } : {}) }
  return [{ ...conUnion, cables: [...resto, mitad1, mitad2] }, union]
}

/** Bornes con al menos un cable, como "c3:A1". */
export const conectados = (esq: Esquema) => new Set(esq.cables.flatMap((w) => [clave(w.desde), clave(w.hasta)]))

/** Posición en píxeles de cada borne de un componente. */
export function posicionesBornes(c: Componente): { borne: string; p: Punto }[] {
  const def = simbolo(c.simbolo)
  if (!def) return []
  const bornes = c.bornes?.length ? c.bornes : def.bornes
  return def.posiciones.slice(0, bornes.length).map((pos, i) => {
    const g = girar(pos, c.rotacion ?? 0)
    return { borne: bornes[i], p: { x: c.x + g.x * G, y: c.y + g.y * G } }
  })
}

export function posicionBorne(esq: Esquema, p: PuntoConexion): Punto | undefined {
  const c = esq.componentes.find((x) => x.id === p.componente)
  return c && posicionesBornes(c).find((b) => b.borne === p.borne)?.p
}

/**
 * Vértices del recorrido ortogonal de un cable. Sin quiebres: baja (o sube) hasta la mitad, cruza y sigue.
 * Con quiebres: sale del borne en vertical, entre quiebres va primero en horizontal y llega al borne en vertical.
 */
export function vertices(a: Punto, puntos: Punto[], b: Punto): Punto[] {
  const alineados = (p: Punto, q: Punto) => p.x === q.x || p.y === q.y
  if (!puntos.length) {
    if (alineados(a, b)) return [a, b]
    const my = Math.round((a.y + b.y) / 2 / (G / 2)) * (G / 2)
    return [a, { x: a.x, y: my }, { x: b.x, y: my }, b]
  }
  const sec = [a, ...puntos, b]
  const vs = [a]
  for (let i = 1; i < sec.length; i++) {
    const p = sec[i - 1]
    const q = sec[i]
    if (!alineados(p, q)) vs.push(i === 1 ? { x: p.x, y: q.y } : { x: q.x, y: p.y })
    vs.push(q)
  }
  return vs
}

export const ruta = (vs: Punto[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${v.x} ${v.y}`).join('')

/** Lee un esquema guardado. Si no sirve, devuelve null. */
export function leerEsquema(texto: string | null): Esquema | null {
  if (!texto) return null
  try {
    const e = JSON.parse(texto) as Esquema
    return Array.isArray(e?.componentes) && Array.isArray(e?.cables) ? e : null
  } catch {
    return null
  }
}
