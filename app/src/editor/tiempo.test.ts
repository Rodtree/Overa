import { describe, expect, it } from 'vitest'
import { formatoTiempo, leerTiempo } from './tiempo'

describe('leerTiempo', () => {
  it('un número solo son segundos', () => {
    expect(leerTiempo('5')).toBe(5000)
    expect(leerTiempo('1,5')).toBe(1500)
    expect(leerTiempo('0.25')).toBe(250)
  })
  it('acepta milisegundos y segundos con sufijo', () => {
    expect(leerTiempo('250 ms')).toBe(250)
    expect(leerTiempo('250ms')).toBe(250)
    expect(leerTiempo('1,5 s')).toBe(1500)
    expect(leerTiempo('0')).toBe(0)
  })
  it('rechaza lo que no es tiempo o se pasa de una hora', () => {
    expect(leerTiempo('')).toBeNull()
    expect(leerTiempo('abc')).toBeNull()
    expect(leerTiempo('-1')).toBeNull()
    expect(leerTiempo('3601')).toBeNull()
    expect(leerTiempo('3600')).toBe(3_600_000)
  })
})

describe('formatoTiempo', () => {
  it('usa ms por debajo del segundo y s desde ahí', () => {
    expect(formatoTiempo(250)).toBe('250 ms')
    expect(formatoTiempo(0)).toBe('0 ms')
    expect(formatoTiempo(5000)).toBe('5 s')
    expect(formatoTiempo(1250)).toBe('1,25 s')
    expect(formatoTiempo(1001)).toBe('1,001 s')
  })
  it('lo que muestra se puede volver a leer', () => {
    for (const ms of [0, 100, 999, 1000, 1250, 3_600_000]) expect(leerTiempo(formatoTiempo(ms))).toBe(ms)
  })
})
