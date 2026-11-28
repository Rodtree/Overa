// Puente con el motor en Rust (compilado a WebAssembly por wasm-pack).
// La carpeta motor-pkg la genera la compilación; no se edita a mano.
import init, { revisarEsquema, versionMotor } from './motor-pkg/motor.js'
import type { Esquema, Resumen } from './motor-pkg/motor.js'

export type { Esquema, Resumen }

export interface Motor {
  version: string
  revisar: (esquema: Esquema) => Resumen
}

let carga: Promise<Motor> | null = null

/** Carga el motor una sola vez, aunque se llame varias veces. */
export function cargarMotor(): Promise<Motor> {
  carga ??= init().then(() => ({
    version: versionMotor(),
    revisar: revisarEsquema,
  }))
  return carga
}
