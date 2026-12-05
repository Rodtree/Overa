/** Tiempos de los temporizadores: se guardan en milisegundos; en pantalla se escriben en s o ms. */

const MAXIMO_MS = 3_600_000

/**
 * Lee un tiempo escrito por la persona. Un número solo son segundos («1,5»); con sufijo `ms` son
 * milisegundos («250 ms») y con `s`, segundos. Devuelve milisegundos enteros o `null` si no sirve.
 */
export function leerTiempo(texto: string): number | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(ms|s|seg)?\s*$/i.exec(texto)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  const ms = m[2]?.toLowerCase() === 'ms' ? n : n * 1000
  const r = Math.round(ms)
  return Number.isFinite(r) && r >= 0 && r <= MAXIMO_MS ? r : null
}

/** Cómo se muestra un tiempo: «250 ms» por debajo del segundo, «1,25 s» desde ahí. */
export function formatoTiempo(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`
  const s = ms / 1000
  return `${Number.isInteger(s) ? s : String(Math.round(ms) / 1000).replace('.', ',')} s`
}
