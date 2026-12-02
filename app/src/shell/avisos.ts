import type { Sim } from '../useSimulacion'

/** Qué dibujo señala un aviso: designaciones de aparatos e ids de cables. */
export type Objetivo = { nombres: string[]; cables: string[] }
export type Aviso = { tipo: 'falla' | 'aviso' | 'info'; texto: string; objetivo?: Objetivo }

type Estructurado = { nombre?: string; dispositivos?: string[]; cables?: string[] }
const objetivoDe = (x: unknown): Objetivo | undefined => {
  const e = x as Estructurado | undefined
  const nombres = e?.dispositivos ?? (e?.nombre ? [e.nombre] : [])
  const cables = e?.cables ?? []
  return nombres.length || cables.length ? { nombres, cables } : undefined
}

/** Todo lo que el motor avisó, ordenado: fallas, advertencias y el aviso suelto de la interfaz. */
export function avisosDe(sim: Sim): Aviso[] {
  const { carga, estado, aviso } = sim
  const r: Aviso[] = []
  if (carga.fase === 'error') r.push({ tipo: 'falla', texto: `No se pudo cargar el motor: ${carga.mensaje}` })
  if (carga.fase === 'esquema') for (const m of carga.errores) r.push({ tipo: 'falla', texto: m })
  // Los mensajes van en el mismo orden que las fallas y advertencias que los originan.
  estado?.mensajesFallas.forEach((m, i) => r.push({ tipo: 'falla', texto: m, objetivo: objetivoDe(estado.fallas[i]) }))
  estado?.mensajesAdvertencias.forEach((m, i) => r.push({ tipo: 'aviso', texto: m, objetivo: objetivoDe(estado.advertencias[i]) }))
  if (aviso) r.push({ tipo: 'falla', texto: aviso })
  return r
}

