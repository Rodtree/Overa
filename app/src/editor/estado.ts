// Operaciones del editor sobre el esquema. Son funciones puras: reciben un esquema
// y devuelven otro nuevo, así el deshacer es guardar los esquemas anteriores.
import type { Cable, Componente, Esquema, PuntoConexion } from '../motor-pkg/motor.js'
import { G, SIMBOLOS, caja, girar, simbolo, type DefSimbolo, type Punto } from './simbolos'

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

/**
 * Bornes de un aparato dibujados más de una vez (por ejemplo, los polos 1-2 3-4 5-6 de KM1 en dos símbolos, o
 * dos 95-96 del mismo relé térmico). Para el simulador son el mismo borne: quedarían conectados entre sí.
 */
export function bornesRepetidos(esq: Esquema): { nombre: string; bornes: string[]; ids: string[] }[] {
  const porAparato = new Map<string, Map<string, string[]>>()
  for (const c of esq.componentes) {
    if (c.tipo === 'borne') continue
    const m = porAparato.get(c.nombre) ?? new Map<string, string[]>()
    porAparato.set(c.nombre, m)
    const bornes = c.bornes?.length ? c.bornes : (simbolo(c.simbolo)?.bornes ?? [])
    for (const b of new Set(bornes)) m.set(b, [...(m.get(b) ?? []), c.id])
  }
  const salida: { nombre: string; bornes: string[]; ids: string[] }[] = []
  for (const [nombre, m] of porAparato) {
    const rep = [...m].filter(([, ids]) => ids.length > 1)
    if (rep.length) salida.push({ nombre, bornes: rep.map(([b]) => b), ids: [...new Set(rep.flatMap(([, ids]) => ids))] })
  }
  return salida
}

/** Texto del aviso: "KM1: 1-2 3-4 5-6 dibujados dos veces". Junta los bornes de a pares cuando se puede. */
export function avisoRepetidos(r: { nombre: string; bornes: string[] }): string {
  const bs = r.bornes
  const pares: string[] = []
  for (let i = 0; i < bs.length; i++) {
    const a = Number(bs[i])
    if (i + 1 < bs.length && Number(bs[i + 1]) === a + 1 && a % 2 === 1) {
      pares.push(`${bs[i]}-${bs[i + 1]}`)
      i++
    } else pares.push(bs[i])
  }
  return `${r.nombre}: ${pares.join(' ')} ${bs.length > 1 ? 'están dibujados' : 'está dibujado'} más de una vez (quedan conectados entre sí)`
}

/** Bornes que ya usan los símbolos de un aparato (todos los que comparten designación). */
function bornesUsados(esq: Esquema, nombre: string, salvo?: string) {
  return esq.componentes.filter((c) => c.nombre === nombre && c.id !== salvo).flatMap((c) => c.bornes ?? [])
}

/**
 * Numeración IEC 60947 del próximo contacto de un aparato.
 * Auxiliares: NA 13-14 y NC 11-12; si ya están, siguen 23-24 / 21-22, 33-34 / 31-32…
 * Temporizados: NC 55-56, 65-66… y NA 67-68, 77-78…
 * Devuelve null si el aparato ya usa todos los números de ese tipo de contacto.
 */
export function numerarContacto(def: DefSimbolo, usados: string[], estilo: EstiloContacto = 'normal'): string[] | null {
  const viejo = def.forma === 'temporizado_na' || def.forma === 'temporizado_nc'
  const nc = def.contacto === 'nc' || def.forma === 'temporizado_nc'
  if (!def.contacto && !viejo) return def.bornes
  // El NA arranca en 13-14 y el NC en 11-12 (temporizados 55-56 y 67-68), sin importar qué se dibujó antes.
  // Solo si ese ya está en el aparato se pasa al siguiente número libre del mismo tipo.
  const temporizado = viejo || (def.tipo === 'contacto' && estilo === 'temporizado')
  const desde = temporizado ? (nc ? 5 : 6) : 1
  const polos = Math.max(def.bornes.length / 2, 1)
  // El relé térmico tiene un solo contacto de cada clase: 95-96 y 97-98.
  if (def.tipo === 'contacto' && estilo === 'termico') {
    const bs = conNumero(def, 1, estilo)
    return bs.some((b) => usados.includes(b)) ? null : bs
  }
  for (let n = desde; n <= 9 - polos + 1; n++) {
    const bs = conNumero(def, n, estilo)
    if (!bs.some((b) => usados.includes(b))) return bs
  }
  return null
}

/** Cómo numera sus contactos el aparato dueño de una designación (los contactos genéricos lo siguen). */
export type EstiloContacto = 'normal' | 'temporizado' | 'termico'

export function estiloDeAparato(esq: Esquema, nombre: string): EstiloContacto {
  const dueno = esq.componentes.find((c) => c.nombre === nombre && c.tipo !== 'contacto')
  if (dueno?.tipo === 'temporizador_conexion' || dueno?.tipo === 'temporizador_desconexion') return 'temporizado'
  if (dueno?.tipo === 'rele_termico') return 'termico'
  return 'normal'
}

/** Bornes de un contacto (de uno o varios polos) con el número de orden dado, el primero de la serie. */
export function conNumero(def: DefSimbolo, n: number, estilo: EstiloContacto = 'normal'): string[] {
  const viejo = def.forma === 'temporizado_na' || def.forma === 'temporizado_nc'
  const nc = def.contacto === 'nc' || def.forma === 'temporizado_nc'
  const generico = def.tipo === 'contacto'
  if (generico && estilo === 'termico') return nc ? ['95', '96'] : ['97', '98']
  const temporizado = viejo || (generico && estilo === 'temporizado')
  const [a, b] = temporizado ? (nc ? [5, 6] : [7, 8]) : nc ? [1, 2] : [3, 4]
  const polos = Math.max(def.bornes.length / 2, 1)
  return Array.from({ length: polos }, (_, i) => [`${n + i}${a}`, `${n + i}${b}`]).flat()
}

/** ¿El número de orden de este símbolo se puede cambiar a mano? */
export const esNumerable = (def: DefSimbolo | undefined) =>
  !!def && (!!def.contacto || def.forma === 'temporizado_na' || def.forma === 'temporizado_nc')

/** Designaciones de contactores y relés auxiliares, sin repetir, en orden de aparición. */
export const contactores = (esq: Esquema) => [
  ...new Set(esq.componentes.filter((c) => c.tipo === 'contactor' || c.tipo === 'rele_auxiliar').map((c) => c.nombre)),
]

/** Tipos que no son dueños de un contacto genérico. */
const SIN_CONTACTOS: Componente['tipo'][] = [
  'contacto',
  'alimentacion_trifasica',
  'alimentacion_monofasica',
  'alimentacion_continua',
  'motor_trifasico3_bornes',
  'motor_trifasico6_bornes',
  'motor_monofasico',
  'luz_piloto',
  'borne',
  'enclavamiento_mecanico',
]

/** Un enclavamiento nuevo vincula los dos últimos contactores dibujados. */
const ultimosContactores = (esq: Esquema) => contactores(esq).slice(-2)

/** Símbolo que define al aparato (bobina, polos del térmico): los demás de su tipo se enlazan a él. */
const esPrincipal = (id?: string) => {
  const d = simbolo(id)
  return !!d && !d.enlaza && SIMBOLOS.some((o) => o.tipo === d.tipo && o.enlaza)
}

/**
 * Referencias cruzadas de una bobina: los contactos de su aparato dibujados en otros símbolos,
 * en renglones (polos, NA y NC). Vacío si no es una bobina o si no tiene contactos dibujados.
 */
export function referencias(esq: Esquema, id: string): string[] {
  const c = esq.componentes.find((x) => x.id === id)
  const def = simbolo(c?.simbolo)
  if (!c || !def || (def.forma !== 'bobina' && def.forma !== 'bobina_temporizada')) return []
  const polos: string[] = []
  const na: string[] = []
  const nc: string[] = []
  for (const o of esq.componentes) {
    if (o.id === c.id || o.nombre !== c.nombre) continue
    const b = o.bornes ?? []
    for (let i = 0; i + 1 < b.length; i += 2) {
      const par = `${b[i]}-${b[i + 1]}`
      if (b[i].length === 1) polos.push(par)
      else if ('37'.includes(b[i][1])) na.push(par)
      else nc.push(par)
    }
  }
  const orden = (xs: string[]) => [...new Set(xs)].sort((a, b) => parseInt(a) - parseInt(b)).join(' ')
  return [polos.length ? orden(polos) : '', na.length ? `NA ${orden(na)}` : '', nc.length ? `NC ${orden(nc)}` : ''].filter(Boolean)
}

/** Agrega un símbolo en (x, y) y devuelve el esquema nuevo y el id del componente. */
export function agregar(esq: Esquema, simboloId: string, x: number, y: number): [Esquema, string] {
  const def = simbolo(simboloId)
  if (!def) return [esq, '']
  const id = proximoId(
    esq.componentes.map((c) => c.id),
    'c',
  )
  // Un contacto o los polos toman la designación del último aparato de ese tipo.
  // El símbolo principal de un aparato (bobina, polos del térmico) toma el nombre del último aparato de su tipo
  // que todavía no lo tiene: por ejemplo, si se dibujaron primero los contactos de KM1.
  const sinPrincipal = esPrincipal(def.id)
    ? esq.componentes.findLast(
        (c) => c.tipo === def.tipo && !esq.componentes.some((o) => o.nombre === c.nombre && esPrincipal(o.simbolo)),
      )
    : undefined
  // Un contacto genérico se enlaza con el último aparato que puede tener contactos.
  const ultimo =
    def.tipo === 'contacto'
      ? esq.componentes.findLast((c) => !SIN_CONTACTOS.includes(c.tipo))
      : def.enlaza
        ? esq.componentes.findLast((c) => c.tipo === def.tipo)
        : sinPrincipal
  let nombre = ultimo?.nombre ?? proximoNombre(esq, def.prefijo)
  let bornes = numerarContacto(def, bornesUsados(esq, nombre), estiloDeAparato(esq, nombre))
  if (!bornes) {
    // Ese aparato ya no tiene números libres para este contacto: va a uno nuevo.
    nombre = proximoNombre(esq, def.prefijo)
    bornes = numerarContacto(def, []) ?? def.bornes
  }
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
    bornes,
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
  const comp = esq.componentes.find((c) => c.id === id)
  if (!comp) return esq
  const e = {
    ...esq,
    componentes: esq.componentes.filter((c) => c.id !== id),
    cables: esq.cables.filter((w) => w.desde.componente !== id && w.hasta.componente !== id),
  }
  return seguirVinculos(e, comp.nombre, null)
}

/**
 * Los enclavamientos guardan nombres de contactores. Si ya no queda ningún contactor con el nombre viejo,
 * se cambia por el nuevo (o se deja vacío si se borró).
 */
function seguirVinculos(esq: Esquema, viejo: string, nuevo: string | null): Esquema {
  if (esq.componentes.some((c) => c.nombre === viejo && (c.tipo === 'contactor' || c.tipo === 'rele_auxiliar'))) return esq
  return {
    ...esq,
    componentes: esq.componentes.map((c) =>
      c.tipo === 'enclavamiento_mecanico' && c.parametros?.vincula?.includes(viejo)
        ? { ...c, parametros: { ...c.parametros, vincula: c.parametros.vincula.map((n) => (n === viejo ? (nuevo ?? '') : n)) } }
        : c,
    ),
  }
}

/** Cambia los bornes de un símbolo y lleva sus cables a los bornes nuevos (en el mismo orden). */
function conBornes(esq: Esquema, id: string, nuevos: string[]): Esquema {
  const viejos = esq.componentes.find((c) => c.id === id)?.bornes ?? []
  const traducir = (p: PuntoConexion) =>
    p.componente === id && viejos.includes(p.borne) ? { ...p, borne: nuevos[viejos.indexOf(p.borne)] } : p
  return {
    ...cambiar(esq, id, (c) => ({ ...c, bornes: nuevos })),
    cables: esq.cables.map((w) => ({ ...w, desde: traducir(w.desde), hasta: traducir(w.hasta) })),
  }
}

export const borrarCable = (esq: Esquema, id: string): Esquema => ({
  ...esq,
  cables: esq.cables.filter((w) => w.id !== id),
})

/** Por qué no se puede usar esa designación en ese símbolo, o null si se puede. */
export function errorNombre(esq: Esquema, id: string, nombre: string): string | null {
  const limpio = nombre.trim().toUpperCase()
  const comp = esq.componentes.find((c) => c.id === id)
  if (!comp) return null
  if (!limpio) return 'La designación no puede quedar vacía.'
  // Un contacto genérico puede llevar el nombre de cualquier aparato: así se enlaza con él.
  const otro =
    comp.tipo === 'contacto'
      ? undefined
      : esq.componentes.find((c) => c.nombre === limpio && c.tipo !== comp.tipo && c.tipo !== 'contacto')
  if (otro) return `${limpio} ya es otro aparato (${simbolo(otro.simbolo)?.rotulo ?? otro.tipo}).`
  const def = simbolo(comp.simbolo)
  if (limpio !== comp.nombre && esNumerable(def) && !numerarContacto(def!, bornesUsados(esq, limpio, id), estiloDeAparato(esq, limpio)))
    return `${limpio} ya no tiene números libres para otro contacto de este tipo.`
  return null
}

/**
 * Cambia la designación de un símbolo. Si es un contacto, se renumera para no chocar con el aparato nuevo
 * y sus cables lo siguen. Si el nombre no sirve (vacío o de otro tipo de aparato), no cambia nada.
 */
export function renombrar(esq: Esquema, id: string, nombre: string): Esquema {
  const limpio = nombre.trim().toUpperCase()
  const comp = esq.componentes.find((c) => c.id === id)
  if (!comp || comp.nombre === limpio || errorNombre(esq, id, limpio)) return esq
  const def = simbolo(comp.simbolo)
  let e = cambiar(esq, id, (c) => ({ ...c, nombre: limpio }))
  if (esNumerable(def)) e = conBornes(e, id, numerarContacto(def!, bornesUsados(esq, limpio, id), estiloDeAparato(esq, limpio)) ?? comp.bornes ?? [])
  return seguirVinculos(e, comp.nombre, limpio)
}

/**
 * Cambia el número de orden de un contacto (el 1 de 13-14). Los cables siguen al borne.
 * No deja repetir un número que ya usa otro contacto del mismo aparato.
 */
export function renumerar(esq: Esquema, id: string, n: number): Esquema {
  const comp = esq.componentes.find((c) => c.id === id)
  const def = simbolo(comp?.simbolo)
  const polos = Math.max((def?.bornes.length ?? 2) / 2, 1)
  if (!comp || !esNumerable(def) || !Number.isInteger(n) || n < 1 || n + polos - 1 > 9) return esq
  const nuevos = conNumero(def!, n, estiloDeAparato(esq, comp.nombre))
  const usados = bornesUsados(esq, comp.nombre, id)
  if (nuevos.some((b) => usados.includes(b))) return esq
  return conBornes(esq, id, nuevos)
}

/** Por qué no se puede usar ese número de contacto, o null si se puede. */
export function errorNumero(esq: Esquema, id: string, texto: string): string | null {
  const comp = esq.componentes.find((c) => c.id === id)
  const def = simbolo(comp?.simbolo)
  const n = Number(texto)
  if (!comp || !def) return null
  const polos = Math.max(def.bornes.length / 2, 1)
  if (!Number.isInteger(n) || n < 1 || n + polos - 1 > 9)
    return polos > 1 ? `Con ${polos} polos tiene que ser del 1 al ${10 - polos}.` : 'Tiene que ser un número del 1 al 9.'
  const usado = conNumero(def, n, estiloDeAparato(esq, comp.nombre)).find((b) => bornesUsados(esq, comp.nombre, id).includes(b))
  return usado ? `${comp.nombre} ya tiene un contacto con el borne ${usado}.` : null
}

export const cambiarParametros = (esq: Esquema, id: string, parametros: Componente['parametros']) =>
  cambiar(esq, id, (c) => ({ ...c, parametros }))

/** Pone (o saca, con `undefined`) el color de dibujo de varios componentes. Los demás parámetros quedan como estaban. */
export function cambiarColorDibujo(esq: Esquema, ids: string[], color: string | undefined): Esquema {
  const elegidos = new Set(ids)
  return {
    ...esq,
    componentes: esq.componentes.map((c) => {
      if (!elegidos.has(c.id)) return c
      const { colorDibujo: _viejo, ...resto } = c.parametros ?? {}
      const parametros = color ? { ...resto, colorDibujo: color } : resto
      const { parametros: _p, ...sinParametros } = c
      return Object.keys(parametros).length ? { ...sinParametros, parametros } : sinParametros
    }),
  }
}

/** Une dos bornes con un cable, pasando por los puntos de quiebre. No repite cables ni une un borne consigo mismo. */
export function cablear(esq: Esquema, a: PuntoConexion, b: PuntoConexion, puntos: Punto[] = []): [Esquema, string | null] {
  if (clave(a) === clave(b)) return [esq, null]
  const existe = (p: PuntoConexion) => esq.componentes.some((c) => c.id === p.componente)
  if (!existe(a) || !existe(b)) return [esq, null]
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

/** Índice del tramo del recorrido `vs` más cercano al punto `p`. */
export function tramoCercano(vs: Punto[], p: Punto): number {
  let mejor = 0
  let dmin = Infinity
  for (let i = 1; i < vs.length; i++) {
    const d = distancia(p, vs[i - 1], vs[i])
    if (d < dmin) {
      dmin = d
      mejor = i - 1
    }
  }
  return mejor
}

/**
 * Corre el tramo `i` de un cable (entre los vértices i e i+1 de su recorrido), en perpendicular, a la línea
 * que pasa por `p`. Si el tramo sale de un borne, se agrega un tramito que lo une con el borne, como en CADe_SIMU.
 */
export function moverTramo(esq: Esquema, cableId: string, i: number, p: Punto): Esquema {
  const w = esq.cables.find((c) => c.id === cableId)
  const a = w && posicionBorne(esq, w.desde)
  const b = w && posicionBorne(esq, w.hasta)
  if (!w || !a || !b) return esq
  let vs = vertices(a, w.puntos ?? [], b)
  if (i < 0 || i >= vs.length - 1) return esq
  const horizontal = vs[i].y === vs[i + 1].y
  if (horizontal && vs[i].x === vs[i + 1].x) return esq
  if (horizontal ? p.y === vs[i].y : p.x === vs[i].x) return esq
  // Los bornes no se mueven: si el tramo toca uno, se duplica el extremo para que quede un tramito.
  if (i === vs.length - 2) vs = [...vs, b]
  if (i === 0) {
    vs = [a, ...vs]
    i = 1
  }
  vs = vs.map((v, j) => (j === i || j === i + 1 ? (horizontal ? { x: v.x, y: p.y } : { x: p.x, y: v.y }) : v))
  // Sin puntos repetidos ni intermedios en línea recta.
  const limpio: Punto[] = []
  for (const v of vs) {
    const u = limpio[limpio.length - 1]
    if (u && u.x === v.x && u.y === v.y) continue
    const t = limpio[limpio.length - 2]
    if (t && u && ((t.x === u.x && u.x === v.x) || (t.y === u.y && u.y === v.y))) limpio.pop()
    limpio.push(v)
  }
  const puntos = limpio.slice(1, -1)
  if (limpio.length === 2 && limpio[0].x !== limpio[1].x && limpio[0].y !== limpio[1].y) return esq
  return {
    ...esq,
    cables: esq.cables.map((c) => (c.id === cableId ? (puntos.length ? { ...c, puntos } : { id: c.id, desde: c.desde, hasta: c.hasta }) : c)),
  }
}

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

/** Selección de varios elementos a la vez. */
export interface Grupo {
  componentes: string[]
  cables: string[]
}

/**
 * Mueve varios componentes juntos. Los quiebres de los cables que unen dos componentes del grupo
 * se mueven con ellos, así el dibujo no se deforma.
 */
export function moverGrupo(esq: Esquema, ids: string[], dx: number, dy: number): Esquema {
  if (!dx && !dy) return esq
  const dentro = new Set(ids)
  return {
    ...esq,
    componentes: esq.componentes.map((c) => (dentro.has(c.id) ? { ...c, x: c.x + dx, y: c.y + dy } : c)),
    cables: esq.cables.map((w) =>
      w.puntos?.length && dentro.has(w.desde.componente) && dentro.has(w.hasta.componente)
        ? { ...w, puntos: w.puntos.map((q) => ({ x: q.x + dx, y: q.y + dy })) }
        : w,
    ),
  }
}

/** Borra varios componentes (con sus cables) y cables sueltos. */
export function borrarGrupo(esq: Esquema, g: Grupo): Esquema {
  let e = esq
  for (const id of g.cables) e = borrarCable(e, id)
  for (const id of g.componentes) e = borrar(e, id)
  return e
}

/** Caja de un componente en el lienzo, en píxeles, ya girada. */
export function cajaEnLienzo(c: Componente) {
  const def = simbolo(c.simbolo)
  if (!def) return { x0: c.x, y0: c.y, x1: c.x, y1: c.y }
  const k = caja(def)
  const a = girar({ x: k.x, y: k.y }, c.rotacion ?? 0)
  const b = girar({ x: k.x + k.w, y: k.y + Math.max(k.h, 1) }, c.rotacion ?? 0)
  return {
    x0: c.x + Math.min(a.x, b.x) * G,
    y0: c.y + Math.min(a.y, b.y) * G,
    x1: c.x + Math.max(a.x, b.x) * G,
    y1: c.y + Math.max(a.y, b.y) * G,
  }
}

/**
 * Lo que queda dentro de un rectángulo de selección: los componentes enteros adentro
 * y los cables cuyos dos extremos son de esos componentes.
 */
export function dentroDe(esq: Esquema, r: { x0: number; y0: number; x1: number; y1: number }): Grupo {
  const x0 = Math.min(r.x0, r.x1)
  const x1 = Math.max(r.x0, r.x1)
  const y0 = Math.min(r.y0, r.y1)
  const y1 = Math.max(r.y0, r.y1)
  const componentes = esq.componentes
    .filter((c) => {
      const k = cajaEnLienzo(c)
      return k.x0 >= x0 && k.x1 <= x1 && k.y0 >= y0 && k.y1 <= y1
    })
    .map((c) => c.id)
  const ids = new Set(componentes)
  const cables = esq.cables.filter((w) => ids.has(w.desde.componente) && ids.has(w.hasta.componente)).map((w) => w.id)
  return { componentes, cables }
}

/** Lo que se copia: los componentes elegidos y los cables que unen dos de ellos. */
export interface Recorte {
  componentes: Componente[]
  cables: Cable[]
}

export function copiar(esq: Esquema, ids: string[]): Recorte {
  const dentro = new Set(ids)
  return {
    componentes: esq.componentes.filter((c) => dentro.has(c.id)),
    cables: esq.cables.filter((w) => dentro.has(w.desde.componente) && dentro.has(w.hasta.componente)),
  }
}

/**
 * Pega un recorte corrido (dx, dy). Cada aparato copiado con su símbolo principal (bobina, pulsador, motor…)
 * pasa a ser uno nuevo con la próxima designación libre, y todos sus símbolos lo siguen. Si se copiaron solo
 * contactos de un aparato, siguen siendo de ese aparato y se renumeran para no repetir bornes.
 * Devuelve el esquema y los ids nuevos.
 */
export function pegar(esq: Esquema, r: Recorte, dx: number, dy: number): [Esquema, string[]] {
  let e = esq
  const nombres = new Map<string, string>()
  for (const c of r.componentes) {
    if (nombres.has(c.nombre)) continue
    const def = simbolo(c.simbolo)
    const conPrincipal = r.componentes.some((o) => o.nombre === c.nombre && !simbolo(o.simbolo)?.enlaza)
    if (!def || !conPrincipal) {
      nombres.set(c.nombre, c.nombre)
      continue
    }
    // Se reserva el nombre agregando un marcador, para que el próximo aparato no lo repita.
    const nuevo = proximoNombre(e, def.prefijo)
    nombres.set(c.nombre, nuevo)
    e = { ...e, componentes: [...e.componentes, { ...c, id: '__reserva', nombre: nuevo }] }
  }
  e = { ...e, componentes: e.componentes.filter((c) => c.id !== '__reserva') }

  const ids = new Map<string, string>()
  const nuevos: Componente[] = []
  for (const c of r.componentes) {
    const id = proximoId([...e.componentes, ...nuevos].map((x) => x.id), 'c')
    ids.set(c.id, id)
    const nombre = nombres.get(c.nombre)!
    const def = simbolo(c.simbolo)
    // Contactos que siguen en el mismo aparato: próximo número libre.
    const bornes =
      nombre === c.nombre && esNumerable(def)
        ? numerarContacto(def!, [...e.componentes, ...nuevos].filter((o) => o.nombre === nombre).flatMap((o) => o.bornes ?? []), estiloDeAparato(e, nombre))
        : c.bornes
    // Sin número libre en su aparato, ese contacto no se pega (y tampoco sus cables).
    if (!bornes) continue
    const vincula = c.parametros?.vincula?.map((n) => nombres.get(n) ?? n)
    nuevos.push({
      ...c,
      id,
      nombre,
      bornes,
      x: c.x + dx,
      y: c.y + dy,
      parametros: vincula ? { ...c.parametros, vincula } : c.parametros,
    })
  }
  // Los bornes de los contactos renumerados cambian: los cables los siguen.
  const borneNuevo = (p: PuntoConexion) => {
    const viejo = r.componentes.find((c) => c.id === p.componente)
    const nuevo = nuevos.find((c) => c.id === ids.get(p.componente))
    const i = viejo?.bornes?.indexOf(p.borne) ?? -1
    return { componente: ids.get(p.componente)!, borne: i >= 0 && nuevo?.bornes ? nuevo.bornes[i] : p.borne }
  }
  const cables: Cable[] = []
  for (const w of r.cables) {
    const pegado = (p: PuntoConexion) => nuevos.some((c) => c.id === ids.get(p.componente))
    if (!pegado(w.desde) || !pegado(w.hasta)) continue
    const id = proximoId([...e.cables, ...cables].map((x) => x.id), 'w')
    cables.push({
      id,
      desde: borneNuevo(w.desde),
      hasta: borneNuevo(w.hasta),
      ...(w.puntos?.length ? { puntos: w.puntos.map((q) => ({ x: q.x + dx, y: q.y + dy })) } : {}),
    })
  }
  return [{ ...e, componentes: [...e.componentes, ...nuevos], cables: [...e.cables, ...cables] }, nuevos.map((c) => c.id)]
}

/** Gira 90° un grupo de componentes alrededor de su centro (con los quiebres de sus cables internos). */
export function rotarGrupo(esq: Esquema, ids: string[]): Esquema {
  const dentro = new Set(ids)
  const comps = esq.componentes.filter((c) => dentro.has(c.id))
  if (!comps.length) return esq
  const cx = ajustarG((Math.min(...comps.map((c) => c.x)) + Math.max(...comps.map((c) => c.x))) / 2)
  const cy = ajustarG((Math.min(...comps.map((c) => c.y)) + Math.max(...comps.map((c) => c.y))) / 2)
  const girarPunto = (q: Punto) => {
    const g = girar({ x: q.x - cx, y: q.y - cy }, 90)
    return { x: ajustarG(cx + g.x), y: ajustarG(cy + g.y) }
  }
  return {
    ...esq,
    componentes: esq.componentes.map((c) =>
      dentro.has(c.id) ? { ...c, ...girarPunto(c), rotacion: ((c.rotacion ?? 0) + 90) % 360 } : c,
    ),
    cables: esq.cables.map((w) =>
      w.puntos?.length && dentro.has(w.desde.componente) && dentro.has(w.hasta.componente)
        ? { ...w, puntos: w.puntos.map(girarPunto) }
        : w,
    ),
  }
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

/** Cambia un sensor de contacto NA a NC (o al revés): el símbolo y los bornes cambian y los cables los siguen. */
export function cambiarContactoSensor(esq: Esquema, id: string, nc: boolean): Esquema {
  const comp = esq.componentes.find((c) => c.id === id)
  const def = simbolo(comp?.simbolo)
  if (!comp || !def || def.tipo !== 'sensor' || !def.forma.startsWith('sensor_')) return esq
  const nuevoId = def.id.replace(/_(na|nc)$/, nc ? '_nc' : '_na')
  if (nuevoId === def.id) return esq
  const n = (comp.bornes?.[0] ?? '1')[0]
  const e = cambiar(esq, id, (c) => ({ ...c, simbolo: nuevoId }))
  return conBornes(e, id, nc ? [`${n}1`, `${n}2`] : [`${n}3`, `${n}4`])
}
