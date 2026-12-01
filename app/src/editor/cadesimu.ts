// Importar archivos de CADe_SIMU (.cad) y pasarlos a un esquema de Overá.
//
// El .cad es texto (latin-1). Arranca con "CADe_SIMU" y sigue una lista de elementos hasta "$$$". Cada elemento:
//   *<n>*<código>#<designación>##<borne1>#…#<borne8>*<23 números separados por *>#<texto opcional>
// Los números 8 y 9 son la posición (x, y); en los cables, 10 y 11 son el otro extremo. Las posiciones van en
// unidades de CADe_SIMU: 3 unidades son un cuadro de la grilla de Overá (los polos van cada 6, como acá cada 2).
//
// Lo que se reconoce se dibuja con los símbolos de Overá, ubicado donde estaba. Los cables no se copian tramo por
// tramo: se arma cada nodo (cables y puntos de unión de CADe_SIMU) y se vuelven a trazar con el recorrido automático.
import type { Componente, Esquema, PuntoConexion } from '../motor-pkg/motor.js'
import { cablear, esquemaVacio, posicionesBornes } from './estado'
import { rutear } from './rutear'
import { G, simbolo, type Punto } from './simbolos'

interface Elemento {
  codigo: number
  nombre: string
  bornes: string[]
  x: number
  y: number
  x2: number
  y2: number
  numeros: number[]
}

/** Lee la lista de elementos. Null si no es un archivo de CADe_SIMU. */
export function leerElementos(texto: string): Elemento[] | null {
  if (!texto.startsWith('CADe_SIMU')) return null
  const fin = texto.indexOf('$$$')
  const lista = fin >= 0 ? texto.slice(0, fin) : texto
  const inicio = /\*(\d+)\*(\d+)#/y
  const elementos: Elemento[] = []
  let pos = 'CADe_SIMU'.length
  while (pos < lista.length) {
    inicio.lastIndex = pos
    const m = inicio.exec(lista)
    if (!m) break
    pos = inicio.lastIndex
    // Cabecera: designación y bornes, hasta el primer "*".
    const estrella = lista.indexOf('*', pos)
    if (estrella < 0) break
    const cabecera = lista.slice(pos, estrella).split('#')
    pos = estrella + 1
    // 23 números; el último termina en "#".
    const numeros: number[] = []
    for (let i = 0; i < 23; i++) {
      const corte = i < 22 ? lista.indexOf('*', pos) : lista.indexOf('#', pos)
      if (corte < 0) return elementos
      numeros.push(Number(lista.slice(pos, corte)))
      pos = corte + 1
    }
    // Texto opcional (una IP, un rótulo) hasta el próximo elemento.
    const proximo = lista.slice(pos).search(/\*\d+\*\d+#/)
    pos = proximo < 0 ? lista.length : pos + proximo
    elementos.push({
      codigo: Number(m[2]),
      nombre: (cabecera[0] ?? '').trim().replace(/^-/, ''),
      bornes: cabecera.slice(2, 10).map((b) => b.trim()),
      x: numeros[8],
      y: numeros[9],
      x2: numeros[10],
      y2: numeros[11],
      numeros,
    })
  }
  return elementos
}

const CABLES = new Set([4000, 4009, 4010, 4018, 4019])
const UNION = 4001
/** Rótulos, textos, marcos y etiquetas: no son parte del circuito. */
const DIBUJO = new Set([2, 8, 8023, 20000])
const PLC = new Set([10204, 10205, 10206])

/** Borne de CADe_SIMU → borne de Overá, y dónde queda (en unidades de CADe_SIMU, desde la posición del elemento). */
type Borne = [cad: string, overa: string, dx: number, dy: number]
interface Pieza {
  simbolo: string
  bornes: Borne[]
}

const tripolar = (alto: number): Borne[] => [
  ['1', '1', 0, 0],
  ['3', '3', 6, 0],
  ['5', '5', 12, 0],
  ['2', '2', 0, alto],
  ['4', '4', 6, alto],
  ['6', '6', 12, alto],
]

/** Elementos con un solo símbolo de Overá y bornes fijos. */
const PIEZAS: Record<number, Pieza> = {
  3005: { simbolo: 'red_trifasica', bornes: [['L1', 'L1', 0, 0], ['L2', 'L2', 6, 0], ['L3', 'L3', 12, 0], ['PE', 'PE', 18, 0]] },
  3007: {
    simbolo: 'red_trifasica',
    bornes: [['L1', 'L1', 0, 0], ['L2', 'L2', 6, 0], ['L3', 'L3', 12, 0], ['N', 'N', 18, 0], ['PE', 'PE', 24, 0]],
  },
  3008: { simbolo: 'red_monofasica', bornes: [['L', 'L', 0, 0]] },
  3009: { simbolo: 'red_monofasica', bornes: [['N', 'N', 0, 0]] },
  1000: { simbolo: 'motor3', bornes: [['U1', 'U1', 0, 0], ['V1', 'V1', 6, 0], ['W1', 'W1', 12, 0], ['PE', 'PE', 18, 0]] },
  1001: {
    simbolo: 'motor6',
    bornes: [
      ['U1', 'U1', 0, 0],
      ['V1', 'V1', 6, 0],
      ['W1', 'W1', 12, 0],
      ['PE', 'PE', 18, 0],
      ['W2', 'W2', 0, 24],
      ['U2', 'U2', 6, 24],
      ['V2', 'V2', 12, 24],
    ],
  },
  2001: { simbolo: 'contactor_polos', bornes: tripolar(12) },
  6009: { simbolo: 'guardamotor', bornes: tripolar(21) },
  6007: { simbolo: 'termico_polos', bornes: tripolar(12) },
  6010: { simbolo: 'termomagnetica', bornes: [['1', '1', 0, 0], ['2', '2', 0, 21]] },
  8005: { simbolo: 'pulsador_nc', bornes: [['11', '11', 0, 0], ['12', '12', 0, 12]] },
  8000: { simbolo: 'pulsador_na', bornes: [['13', '13', 0, 0], ['14', '14', 0, 12]] },
  8101: { simbolo: 'piloto', bornes: [['X1', 'X1', 0, 0], ['X2', 'X2', 0, 18]] },
  9012: { simbolo: 'piloto', bornes: [['X1', 'X1', 0, 0], ['X2', 'X2', 0, 12]] },
}

const NOMBRES: Record<number, string> = {
  1000: 'motor',
  2001: 'contactor',
  6009: 'guardamotor',
  6020: 'selector de 3 posiciones',
  9040: 'protección',
  10066: 'temporizador de CADe_SIMU',
  3011: 'alimentación',
}

export interface Importado {
  esquema: Esquema
  /** Lo que no se pudo pasar, en castellano, para mostrárselo a quien abre el archivo. */
  avisos: string[]
}

/** Pasa un .cad de CADe_SIMU a un esquema de Overá. */
export function importarCad(texto: string, titulo = 'Esquema de CADe_SIMU'): Importado | { error: string } {
  const elementos = leerElementos(texto)
  if (!elementos) return { error: 'El archivo no es de CADe_SIMU.' }
  const avisos: string[] = []
  const salteados = new Map<string, string[]>()
  const saltear = (motivo: string, nombre: string) => salteados.set(motivo, [...(salteados.get(motivo) ?? []), nombre || '(sin nombre)'])

  // Qué es cada aparato, por su designación: lo dice su símbolo principal (bobina, polos…).
  const dueno = new Map<string, number>()
  for (const el of elementos) if ([9000, 6009, 6007, 8019, 2001].includes(el.codigo) && !dueno.has(el.nombre)) dueno.set(el.nombre, el.codigo)
  for (const el of elementos) if (el.codigo === 9000) dueno.set(el.nombre, 9000)

  let esq: Esquema = { ...esquemaVacio(), titulo }
  /** Bornes de Overá y dónde estaban en CADe_SIMU (en unidades), para armar los nodos. */
  const ubicados: { p: PuntoConexion; x: number; y: number }[] = []
  /** Bornes que van juntos aunque no haya un cable entre ellos (95 y 97 del contacto doble del térmico). */
  const juntos: [PuntoConexion, PuntoConexion][] = []
  /** Puentes de regleta: unen dos puntos sin dibujar nada. */
  const puentes: [string, string][] = []
  const usados = new Map<string, Set<string>>()
  let n = 0
  let redes = 0

  const poner = (simboloId: string, nombre: string, cad: Elemento, bornes: Borne[]): string | null => {
    const def = simbolo(simboloId)
    if (!def) return null
    // El primer borne de CADe_SIMU cae en su mismo lugar: de ahí sale dónde va el símbolo.
    const [, ov0, dx0, dy0] = bornes[0]
    const i0 = def.bornes.indexOf(ov0)
    const rel = def.posiciones[i0 >= 0 ? i0 : 0]
    const id = `c${++n}`
    const comp: Componente = {
      id,
      tipo: def.tipo,
      nombre,
      hoja: 1,
      x: ((cad.x + dx0) / 3 - rel.x) * G,
      y: ((cad.y + dy0) / 3 - rel.y) * G,
      rotacion: 0,
      parametros: {},
      simbolo: def.id,
      bornes: def.bornes.slice(),
    }
    esq = { ...esq, componentes: [...esq.componentes, comp] }
    for (const [, ov, dx, dy] of bornes) ubicados.push({ p: { componente: id, borne: ov }, x: cad.x + dx, y: cad.y + dy })
    const u = usados.get(nombre) ?? new Set()
    for (const [, ov] of bornes) u.add(ov)
    usados.set(nombre, u)
    return id
  }

  /** Contacto auxiliar: el número que trae si sirve y está libre en ese aparato; si no, el próximo libre. */
  const numerar = (nombre: string, cad: string[], na: boolean): [string, string] => {
    const u = usados.get(nombre) ?? new Set()
    const [a, b] = cad
    const sirve = /^\d\d$/.test(a ?? '') && /^\d\d$/.test(b ?? '') && (na ? a[1] === '3' && b[1] === '4' : a[1] === '1' && b[1] === '2')
    if (sirve && !u.has(a) && !u.has(b)) return [a, b]
    for (let k = 1; k <= 9; k++) {
      const par: [string, string] = na ? [`${k}3`, `${k}4`] : [`${k}1`, `${k}2`]
      if (!u.has(par[0]) && !u.has(par[1])) return par
    }
    return na ? ['13', '14'] : ['11', '12']
  }

  for (const el of elementos) {
    if (CABLES.has(el.codigo) || el.codigo === UNION || DIBUJO.has(el.codigo)) continue
    if (PLC.has(el.codigo)) {
      saltear('PLC (Overá todavía no tiene PLC)', el.nombre)
      continue
    }
    if (el.codigo === 4011) {
      // Borne de regleta: deja pasar de arriba a abajo.
      puentes.push([`${el.x},${el.y}`, `${el.x},${el.y + 12}`])
      continue
    }
    const pieza = PIEZAS[el.codigo]
    if (pieza) {
      let nombre = el.nombre
      if (el.codigo === 3005 || el.codigo === 3007) nombre = 'RED'
      else if (el.codigo === 3008 || el.codigo === 3009) nombre = `X${++redes}`
      if (el.codigo === 9012) avisos.push(`${nombre} (bocina) se pasó como luz piloto.`)
      poner(pieza.simbolo, nombre, el, pieza.bornes)
      continue
    }
    if (el.codigo === 9000) {
      poner(/^KA/i.test(el.nombre) ? 'rele_bobina' : 'contactor_bobina', el.nombre, el, [
        ['A1', 'A1', 0, 0],
        ['A2', 'A2', 0, 12],
      ])
      continue
    }
    if (el.codigo === 8019) {
      // Contacto doble del térmico: 95 arriba (común), 96 NC y 98 NA abajo. En Overá van separados, con 95 y 97 unidos.
      const nc = poner('termico_nc', el.nombre, el, [
        ['95', '95', 3, 0],
        ['96', '96', 0, 12],
      ])
      const na = poner('termico_na', el.nombre, { ...el, x: el.x + 6 }, [
        ['97', '97', 0, 0],
        ['98', '98', 0, 12],
      ])
      // El 97 no tiene cable propio en el .cad: va junto con el 95.
      ubicados.pop()
      ubicados.pop()
      ubicados.push({ p: { componente: na!, borne: '98' }, x: el.x + 6, y: el.y + 12 })
      if (nc && na) juntos.push([{ componente: nc, borne: '95' }, { componente: na, borne: '97' }])
      continue
    }
    if (el.codigo === 7000 || el.codigo === 7001 || el.codigo === 2006) {
      const na = el.codigo !== 7001
      const de = dueno.get(el.nombre)
      let sim: string | null = null
      if (de === 9000) sim = /^KA/i.test(el.nombre) ? (na ? 'rele_na' : 'rele_nc') : na ? 'contactor_na' : 'contactor_nc'
      else if (de === 6009) sim = na ? 'guardamotor_na' : 'guardamotor_nc'
      else if (de === 6007 || de === 8019) sim = na ? 'termico_na' : 'termico_nc'
      if (!sim) {
        saltear('contactos de un aparato que no está en el dibujo', el.nombre)
        continue
      }
      const [a, b] = sim.startsWith('termico') ? (na ? ['97', '98'] : ['95', '96']) : numerar(el.nombre, el.bornes, na)
      const id = poner(sim, el.nombre, el, [
        [a, a, 0, 0],
        [b, b, 0, 12],
      ])
      // El símbolo trae otros números por defecto: se le ponen los del contacto.
      if (id) esq = { ...esq, componentes: esq.componentes.map((c) => (c.id === id ? { ...c, bornes: [a, b] } : c)) }
      continue
    }
    saltear(NOMBRES[el.codigo] ? `${NOMBRES[el.codigo]} (todavía no está en Overá)` : 'elementos que Overá todavía no reconoce', el.nombre)
  }

  // ---- Nodos: puntos unidos por cables y uniones de CADe_SIMU. ----
  const padre = new Map<string, string>()
  const raiz = (k: string): string => {
    let r = k
    while (padre.has(r) && padre.get(r) !== r) r = padre.get(r)!
    padre.set(k, r)
    return r
  }
  const unir = (a: string, b: string) => {
    const ra = raiz(a)
    const rb = raiz(b)
    if (ra !== rb) padre.set(ra, rb)
  }
  const tramos = elementos.filter((el) => CABLES.has(el.codigo))
  for (const w of tramos) unir(`${w.x},${w.y}`, `${w.x2},${w.y2}`)
  for (const [a, b] of puentes) unir(a, b)
  // Un extremo, una unión o un borne apoyado en el medio de un tramo se conecta a ese tramo.
  const sobre = (x: number, y: number, w: Elemento) =>
    (w.x === w.x2 && x === w.x && y > Math.min(w.y, w.y2) && y < Math.max(w.y, w.y2)) ||
    (w.y === w.y2 && y === w.y && x > Math.min(w.x, w.x2) && x < Math.max(w.x, w.x2))
  const puntos: [number, number][] = [
    ...tramos.flatMap((w): [number, number][] => [
      [w.x, w.y],
      [w.x2, w.y2],
    ]),
    ...elementos.filter((el) => el.codigo === UNION).map((u): [number, number] => [u.x, u.y]),
    ...ubicados.map((b): [number, number] => [b.x, b.y]),
  ]
  for (const [x, y] of puntos) for (const w of tramos) if (sobre(x, y, w)) unir(`${x},${y}`, `${w.x},${w.y}`)

  const nodos = new Map<string, PuntoConexion[]>()
  for (const b of ubicados) {
    const r = raiz(`${b.x},${b.y}`)
    nodos.set(r, [...(nodos.get(r) ?? []), b.p])
  }

  // ---- Cables: en cada nodo, el árbol más corto entre sus bornes, trazado con el recorrido automático. ----
  const lugar = (p: PuntoConexion): Punto => {
    const c = esq.componentes.find((k) => k.id === p.componente)!
    return posicionesBornes(c).find((b) => b.borne === p.borne)!.p
  }
  const aristas: [PuntoConexion, PuntoConexion, number][] = []
  for (const bs of nodos.values()) {
    if (bs.length < 2) continue
    const dentro = [bs[0]]
    const fuera = bs.slice(1)
    while (fuera.length) {
      let mejor: [number, number, number] = [0, 0, Infinity]
      for (let i = 0; i < dentro.length; i++)
        for (let j = 0; j < fuera.length; j++) {
          const a = lugar(dentro[i])
          const b = lugar(fuera[j])
          const d = Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
          if (d < mejor[2]) mejor = [i, j, d]
        }
      const [i, j, d] = mejor
      aristas.push([dentro[i], fuera[j], d])
      dentro.push(fuera.splice(j, 1)[0])
    }
  }
  for (const [a, b] of juntos) aristas.push([a, b, 0])
  aristas.sort((p, q) => p[2] - q[2])
  for (const [a, b] of aristas) [esq] = cablear(esq, a, b, rutear(esq, a, b) ?? [])

  for (const [motivo, nombres] of salteados) avisos.push(`No se pasaron ${motivo}: ${[...new Set(nombres)].join(', ')}.`)
  if (!esq.componentes.length) return { error: 'El archivo de CADe_SIMU no tiene nada que Overá pueda dibujar todavía.' }
  return { esquema: esq, avisos }
}
