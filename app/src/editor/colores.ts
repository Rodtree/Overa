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

export type Hsv = { h: number; s: number; v: number }

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** `#rrggbb` → [r, g, b] (0–255). */
export function hexARgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbAHex(r: number, g: number, b: number): string {
  const p = (x: number) => limitar(Math.round(x), 0, 255).toString(16).padStart(2, '0')
  return `#${p(r)}${p(g)}${p(b)}`
}

/** h en grados (0–360), s y v entre 0 y 1. */
export function rgbAHsv(r: number, g: number, b: number): Hsv {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const d = max - Math.min(R, G, B)
  let h = 0
  if (d) {
    if (max === R) h = ((G - B) / d) % 6
    else if (max === G) h = (B - R) / d + 2
    else h = (R - G) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max ? d / max : 0, v: max }
}

export function hsvARgb({ h, s, v }: Hsv): [number, number, number] {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [f(5) * 255, f(3) * 255, f(1) * 255].map(Math.round) as [number, number, number]
}

export const hexAHsv = (hex: string): Hsv => rgbAHsv(...hexARgb(hex))
export const hsvAHex = (c: Hsv): string => rgbAHex(...hsvARgb(c))

/** Acepta `#abc`, `abc`, `#aabbcc` o `aabbcc` y devuelve `#aabbcc` en minúscula, o null si no es un color. */
export function normalizarHex(texto: string): string | null {
  let t = texto.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(t)) t = t.replace(/./g, (c) => c + c)
  return /^[0-9a-fA-F]{6}$/.test(t) ? `#${t.toLowerCase()}` : null
}
