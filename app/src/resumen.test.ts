import { describe, expect, it } from 'vitest'
import { describirResumen } from './resumen'

describe('describirResumen', () => {
  it('esquema sin problemas', () => {
    expect(
      describirResumen({ cantidadComponentes: 8, cantidadCables: 8, problemas: [], mensajes: [] }),
    ).toBe('8 componentes, 8 cables: sin problemas')
  })

  it('usa singular cuando corresponde', () => {
    expect(
      describirResumen({
        cantidadComponentes: 1,
        cantidadCables: 1,
        problemas: [{ tipo: 'cable_sobre_si_mismo', cable: 'w1' }],
        mensajes: ['El cable «w1» empieza y termina en el mismo borne.'],
      }),
    ).toBe('1 componente, 1 cable: 1 problema')
  })
})
