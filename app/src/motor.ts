// Puente con el motor en Rust (compilado a WebAssembly por wasm-pack).
// La carpeta motor-pkg la genera la compilación; no se edita a mano.
import init, { Simulacion, revisarEsquema, versionMotor } from './motor-pkg/motor.js'
import type { Accion, Esquema, EstadoSimulacion, Resumen } from './motor-pkg/motor.js'

export type { Accion, Esquema, EstadoSimulacion, Resumen }

export interface Motor {
  version: string
  revisar: (esquema: Esquema) => Resumen
  /** Crea una simulación. Lanza un Error con un mensaje por línea si el esquema tiene errores. */
  simular: (esquema: Esquema) => Simulacion
}

let carga: Promise<Motor> | null = null

/** Carga el motor una sola vez, aunque se llame varias veces. */
export function cargarMotor(): Promise<Motor> {
  carga ??= init().then(() => ({
    version: versionMotor(),
    revisar: revisarEsquema,
    simular: (esquema) => new Simulacion(esquema),
  }))
  return carga
}
