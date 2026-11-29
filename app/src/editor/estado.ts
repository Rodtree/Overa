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
  const ultimo = def.enlaza ? esq.componentes.findLast((c) => c.tipo === def.tipo) : undefined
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

/** Une dos bornes con un cable. No repite cables ni une un borne consigo mismo. */
export function cablear(esq: Esquema, a: PuntoConexion, b: PuntoConexion): [Esquema, string | null] {
  if (clave(a) === clave(b)) return [esq, null]
  const repetido = esq.cables.some(
    (w) => (clave(w.desde) === clave(a) && clave(w.hasta) === clave(b)) || (clave(w.desde) === clave(b) && clave(w.hasta) === clave(a)),
  )
  if (repetido) return [esq, null]
  const id = proximoId(
    esq.cables.map((w) => w.id),
    'w',
  )
  const cable: Cable = { id, desde: a, hasta: b }
  return [{ ...esq, cables: [...esq.cables, cable] }, id]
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

/** Recorrido ortogonal de un cable: baja (o sube) hasta la mitad, cruza y sigue. */
export function ruta(a: Punto, b: Punto): string {
  if (a.x === b.x || a.y === b.y) return `M${a.x} ${a.y}L${b.x} ${b.y}`
  const my = Math.round((a.y + b.y) / 2 / (G / 2)) * (G / 2)
  return `M${a.x} ${a.y}V${my}H${b.x}V${b.y}`
}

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
