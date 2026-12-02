import { describe, expect, it } from 'vitest'
import { aNegro } from './exportar'

describe('aNegro', () => {
  it('pasa los colores a negro', () => {
    expect(aNegro('rgb(28, 86, 176)')).toBe('#000000')
    expect(aNegro('rgb(74, 63, 184)')).toBe('#000000')
    expect(aNegro('color(srgb 0.76 0.15 0.36)')).toBe('#000000')
    expect(aNegro('rgba(120, 66, 18, 0.5)')).toBe('#000000')
  })
  it('deja sin tocar lo que no se ve o es el fondo', () => {
    expect(aNegro('none')).toBe('none')
    expect(aNegro('rgba(0, 0, 0, 0)')).toBe('rgba(0, 0, 0, 0)')
    expect(aNegro('rgb(255, 255, 255)')).toBe('rgb(255, 255, 255)')
    expect(aNegro('color(srgb 1 1 1)')).toBe('color(srgb 1 1 1)')
  })
  it('el negro sigue siendo negro', () => {
    expect(aNegro('rgb(0, 0, 0)')).toBe('#000000')
  })
  it('pasa formatos de color CSS no reconocidos a negro', () => {
    expect(aNegro('hsl(210, 70%, 50%)')).toBe('#000000')
    expect(aNegro('red')).toBe('#000000')
    expect(aNegro('currentColor')).toBe('#000000')
  })
  it('conserva referencias url y también el formato rgb transparente', () => {
    expect(aNegro('url(#degradado)')).toBe('url(#degradado)')
    expect(aNegro('url( #gradiente )')).toBe('url( #gradiente )')
    expect(aNegro('rgba(20, 40, 60, 0)')).toBe('rgba(20, 40, 60, 0)')
  })
})

