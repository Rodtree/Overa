// Variables globales de la simulación que miden los sensores (el motor las guarda; acá solo su aspecto).
import type { Parametros } from '../motor-pkg/motor.js'

export interface InfoVariable {
  nombre: string
  rotulo: string
  unidad: string
  min: number
  max: number
  paso: number
  /** Degradado de la barra: del valor mínimo al máximo (frío→calor, vacío→presión…). */
  gradiente: string
  /** Valor con que arranca la simulación (el mismo que el motor). */
  inicial: number
  /** Consigna y sentido que se proponen al elegir esta variable en un sensor. */
  consigna: number
  sentido: 'sube' | 'baja'
  histeresis: number
}

export const VARIABLES: InfoVariable[] = [
  { nombre: 'temperatura', rotulo: 'Temperatura', unidad: '°C', min: -50, max: 300, paso: 1, gradiente: 'linear-gradient(90deg, #2563eb 0%, #22d3ee 28%, #facc15 62%, #ef4444 100%)', inicial: 20, consigna: 60, sentido: 'sube', histeresis: 2 },
  { nombre: 'presion', rotulo: 'Presión', unidad: 'bar', min: 0, max: 16, paso: 0.1, gradiente: 'linear-gradient(90deg, #86efac 0%, #22c55e 35%, #f59e0b 70%, #dc2626 100%)', inicial: 0, consigna: 6, sentido: 'sube', histeresis: 0.5 },
  { nombre: 'vacio', rotulo: 'Vacío', unidad: 'bar', min: 0, max: 1, paso: 0.01, gradiente: 'linear-gradient(90deg, #e2e8f0 0%, #a78bfa 55%, #4c1d95 100%)', inicial: 0, consigna: 0.6, sentido: 'sube', histeresis: 0.05 },
  { nombre: 'nivel', rotulo: 'Nivel', unidad: '%', min: 0, max: 100, paso: 1, gradiente: 'linear-gradient(90deg, #bae6fd 0%, #38bdf8 50%, #1d4ed8 100%)', inicial: 0, consigna: 80, sentido: 'sube', histeresis: 5 },
  { nombre: 'luz', rotulo: 'Luz', unidad: '%', min: 0, max: 100, paso: 1, gradiente: 'linear-gradient(90deg, #1e1b4b 0%, #a16207 45%, #fde047 100%)', inicial: 0, consigna: 50, sentido: 'sube', histeresis: 5 },
  { nombre: 'distancia', rotulo: 'Distancia a la pieza', unidad: 'mm', min: 0, max: 200, paso: 1, gradiente: 'linear-gradient(90deg, #16a34a 0%, #84cc16 40%, #94a3b8 100%)', inicial: 100, consigna: 10, sentido: 'baja', histeresis: 2 },
]

export const infoVariable = (nombre: string | undefined) => VARIABLES.find((v) => v.nombre === nombre)

/** Variable que cada sensor de la paleta mide al elegir «Medir una variable» (la persona puede cambiarla). */
export function variableSugerida(forma: string): string {
  if (forma.includes('termostato')) return 'temperatura'
  if (forma.includes('presostato')) return 'presion'
  if (forma.includes('vacuostato')) return 'vacio'
  if (forma.includes('barrera')) return 'luz'
  return 'distancia'
}

/** ¿El sensor se acciona solo, según una variable? (Con variable y consigna válidas; si no, se toca.) */
export function sensorMedido(p: Parametros | undefined): boolean {
  return !!infoVariable(p?.variable) && typeof p?.consigna === 'number' && Number.isFinite(p.consigna)
}

/** Parámetros de un sensor que pasa a medir `variable` con los valores propuestos. */
export function medirVariable(p: Parametros | undefined, variable: string): Parametros {
  const v = infoVariable(variable)!
  return { ...p, variable, consigna: v.consigna, sentido: v.sentido, histeresis: v.histeresis }
}

/** Parámetros de un sensor que vuelve a accionarse tocándolo. */
export function sensorManual(p: Parametros | undefined): Parametros {
  const { variable: _v, consigna: _c, histeresis: _h, sentido: _s, ...resto } = p ?? {}
  return resto
}

/** Número como se muestra: coma decimal y sin ceros de más. */
export function numero(n: number): string {
  return String(Math.round(n * 1000) / 1000).replace('.', ',')
}

/** Lee un número escrito con coma o punto; null si no sirve. */
export function leerNumero(texto: string): number | null {
  const n = Number(texto.trim().replace(',', '.'))
  return texto.trim() !== '' && Number.isFinite(n) ? n : null
}
