import { describe, expect, it } from 'vitest'
import { hexARgb, hexAHsv, hsvAHex, normalizarHex, rgbAHex } from './colores'

describe('colores', () => {
  it('pasa de hex a rgb y vuelve', () => {
    expect(hexARgb('#0078ff')).toEqual([0, 120, 255])
    expect(rgbAHex(0, 120, 255)).toBe('#0078ff')
    expect(rgbAHex(-5, 300, 12.4)).toBe('#00ff0c')
  })
  it('pasa por hsv sin perder el color', () => {
    for (const c of ['#0078ff', '#d6336c', '#ffffff', '#000000', '#2b9348', '#808080'])
      expect(hsvAHex(hexAHsv(c))).toBe(c)
    expect(hexAHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 })
  })
  it('normaliza lo que se escribe', () => {
    expect(normalizarHex('#ABC')).toBe('#aabbcc')
    expect(normalizarHex(' 0078FF ')).toBe('#0078ff')
    expect(normalizarHex('#12')).toBeNull()
    expect(normalizarHex('zzzzzz')).toBeNull()
  })
})
