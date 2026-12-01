// Zoom y corrimiento del lienzo.
import type { Esquema } from '../motor-pkg/motor.js'
import { posicionesBornes } from './estado'
import { G } from './simbolos'

export interface Vista {
  ox: number
  oy: number
  escala: number
}

export const ESCALA_MIN = 0.3
export const ESCALA_MAX = 3

/** Vista (zoom y corrimiento) que muestra todo el esquema en un marco de ancho × alto píxeles. */
export function vistaQueEncuadra(esquema: Esquema, ancho: number, alto: number): Vista {
  const puntos = esquema.componentes.flatMap((c) => [{ x: c.x, y: c.y }, ...posicionesBornes(c).map((b) => b.p)])
  if (!puntos.length || !ancho) return { ox: 80, oy: 40, escala: 1 }
  const x0 = Math.min(...puntos.map((q) => q.x)) - 3 * G
  const x1 = Math.max(...puntos.map((q) => q.x)) + 3 * G
  const y0 = Math.min(...puntos.map((q) => q.y)) - 2 * G
  const y1 = Math.max(...puntos.map((q) => q.y)) + 2 * G
  const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, Math.min(ancho / (x1 - x0), alto / (y1 - y0))))
  return { escala, ox: (ancho - (x1 - x0) * escala) / 2 - x0 * escala, oy: (alto - (y1 - y0) * escala) / 2 - y0 * escala }
}
