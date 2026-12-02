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

  it('señala los dos tipos de falla y todos los tipos de advertencia del motor', () => {
    const a = avisosDe(
      simDe({
        fallas: [
          { tipo: 'cortocircuito', potenciales: ['+', '-'], cables: ['w1', 'w2'] },
          { tipo: 'oscilacion', dispositivos: ['KM1', 'KM2'] },
        ],
        mensajesFallas: ['Corto en continua', 'Oscilación'],
        advertencias: [
          { tipo: 'tension_incorrecta', nombre: 'H1', aplicada: 220, nominal: 24 },
          { tipo: 'bloqueado', nombre: 'KM2' },
          { tipo: 'disparo', nombre: 'Q1', motivo: 'cortocircuito' },
          { tipo: 'disparo', nombre: 'F1', motivo: 'falta_de_fase' },
          { tipo: 'falta_de_fase', nombre: 'M1' },
        ],
        mensajesAdvertencias: ['Tensión', 'Bloqueado', 'Disparo por corto', 'Disparo por fase', 'Falta de fase'],
      }),
    )

    expect(a.map(({ tipo, texto }) => [tipo, texto])).toEqual([
      ['falla', 'Corto en continua'],
      ['falla', 'Oscilación'],
      ['aviso', 'Tensión'],
      ['aviso', 'Bloqueado'],
      ['aviso', 'Disparo por corto'],
      ['aviso', 'Disparo por fase'],
      ['aviso', 'Falta de fase'],
    ])
    expect(a.map((x) => x.objetivo)).toEqual([
      { nombres: [], cables: ['w1', 'w2'] },
      { nombres: ['KM1', 'KM2'], cables: [] },
      { nombres: ['H1'], cables: [] },
      { nombres: ['KM2'], cables: [] },
      { nombres: ['Q1'], cables: [] },
      { nombres: ['F1'], cables: [] },
      { nombres: ['M1'], cables: [] },
    ])
  })

  it('no inventa objetivos cuando hay más mensajes que fallas o advertencias', () => {
    const a = avisosDe(
      simDe({
        fallas: [{ tipo: 'oscilacion', dispositivos: ['KM1'] }],
        mensajesFallas: ['Oscilación', 'Mensaje sin falla asociada'],
        advertencias: [{ tipo: 'bloqueado', nombre: 'KM2' }],
        mensajesAdvertencias: ['Bloqueado', 'Mensaje sin advertencia asociada'],
      }),
    )

    expect(a.map((x) => x.objetivo)).toEqual([
      { nombres: ['KM1'], cables: [] },
      undefined,
      { nombres: ['KM2'], cables: [] },
      undefined,
    ])
  })

  it('ignora fallas o advertencias sin mensaje correspondiente', () => {
    const a = avisosDe(
      simDe({
        fallas: [
          { tipo: 'oscilacion', dispositivos: ['KM1'] },
          { tipo: 'cortocircuito', potenciales: ['L1', 'N'], cables: ['w1'] },
        ],
        mensajesFallas: ['Oscilación'],
        advertencias: [
          { tipo: 'bloqueado', nombre: 'KM2' },
          { tipo: 'falta_de_fase', nombre: 'M1' },
        ],
        mensajesAdvertencias: ['Bloqueado'],
      }),
    )

    expect(a.map((x) => x.texto)).toEqual(['Oscilación', 'Bloqueado'])
    expect(a.map((x) => x.objetivo)).toEqual([{ nombres: ['KM1'], cables: [] }, { nombres: ['KM2'], cables: [] }])
  })
})

