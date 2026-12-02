import type { CSSProperties } from 'react'

/** Colores para elegir en el editor: [nombre, código]. Solo cambian el dibujo; lo exportado sale siempre en negro. */
export const COLORES_DIBUJO: [string, string][] = [
  ['Rojo', '#d6336c'],
  ['Naranja', '#e8590c'],
  ['Amarillo', '#e0a800'],
  ['Verde', '#2b9348'],
  ['Turquesa', '#0c8599'],
  ['Azul', '#1c7ed6'],
  ['Violeta', '#7048e8'],
  ['Gris', '#6b7280'],
]

const HEX = /^#[0-9a-fA-F]{6}$/

export const esColorValido = (c: string | undefined): c is string => !!c && HEX.test(c)

/** Estilo en línea que pisa los colores del símbolo y de su designación; sin color elegido no pone nada. */
export function estiloColor(color: string | undefined): CSSProperties | undefined {
  if (!esColorValido(color)) return undefined
  return { ['--simbolo' as string]: color, ['--designacion' as string]: color }
}
