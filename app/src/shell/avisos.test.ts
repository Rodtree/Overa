import { describe, expect, it } from 'vitest'
import { avisosDe } from './avisos'

type Sim = Parameters<typeof avisosDe>[0]

const simDe = (estado: object): Sim => ({ carga: { fase: 'listo' }, aviso: null, estado }) as unknown as Sim

describe('avisos que señalan el dibujo', () => {
  it('une cada mensaje con el aparato o los cables que lo originan', () => {
    const sim = simDe({
      fallas: [{ tipo: 'cortocircuito', potenciales: ['L1', 'N'], cables: ['w1', 'w2'] }, { tipo: 'oscilacion', dispositivos: ['KM1', 'KM2'] }],
      mensajesFallas: ['Cortocircuito', 'Oscila'],
      advertencias: [{ tipo: 'tension_incorrecta', nombre: 'H1', aplicada: 220, nominal: 24 }],
      mensajesAdvertencias: ['H1 con tensión de más'],
    })
    const a = avisosDe(sim)
    expect(a.map((x) => x.texto)).toEqual(['Cortocircuito', 'Oscila', 'H1 con tensión de más'])
    expect(a[0].objetivo).toEqual({ nombres: [], cables: ['w1', 'w2'] })
    expect(a[1].objetivo).toEqual({ nombres: ['KM1', 'KM2'], cables: [] })
    expect(a[2].objetivo).toEqual({ nombres: ['H1'], cables: [] })
  })
  it('un aviso sin aparato ni cable no señala nada', () => {
    const a = avisosDe(simDe({ fallas: [], mensajesFallas: [], advertencias: [{ tipo: 'x' }], mensajesAdvertencias: ['algo'] }))
    expect(a[0].objetivo).toBeUndefined()
  })
})
