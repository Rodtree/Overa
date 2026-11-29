import { describe, expect, it } from 'vitest'
import {
  agregar,
  borrar,
  cablear,
  conectados,
  esquemaVacio,
  posicionesBornes,
  renombrar,
  renumerar,
  rotar,
  ruta,
} from './estado'
import { G, SIMBOLOS, girar } from './simbolos'

const armar = (...ids: string[]) => {
  let e = esquemaVacio()
  for (const id of ids) e = agregar(e, id, 0, 0)[0]
  return e
}

describe('catálogo', () => {
  it('cada símbolo tiene una posición por borne', () => {
    for (const s of SIMBOLOS) expect(s.posiciones.length, s.id).toBe(s.bornes.length)
  })

  it('girar 4 veces vuelve al punto', () => {
    expect(girar({ x: 2, y: 1 }, 90)).toEqual({ x: -1, y: 2 })
    expect(girar({ x: 2, y: 1 }, 360)).toEqual({ x: 2, y: 1 })
  })
})

describe('nombres automáticos', () => {
  it('numera cada aparato nuevo', () => {
    const e = armar('pulsador_nc', 'pulsador_na', 'contactor_bobina', 'contactor_bobina', 'red_monofasica')
    expect(e.componentes.map((c) => c.nombre)).toEqual(['S1', 'S2', 'KM1', 'KM2', 'RED'])
  })

  it('un contacto toma el nombre del último contactor', () => {
    const e = armar('contactor_bobina', 'contactor_bobina', 'contactor_na', 'contactor_polos')
    expect(e.componentes.map((c) => c.nombre)).toEqual(['KM1', 'KM2', 'KM2', 'KM2'])
  })

  it('numera los contactos auxiliares según IEC 60947', () => {
    const e = armar('contactor_bobina', 'contactor_na', 'contactor_nc', 'contactor_na')
    expect(e.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['13', '14'], ['21', '22'], ['33', '34']])
  })

  it('numera los contactos temporizados 55-56 y 67-68', () => {
    const e = armar('tcon_bobina', 'tcon_nc', 'tcon_na')
    expect(e.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['55', '56'], ['67', '68']])
  })

  it('al renombrar un contacto se renumera en el aparato nuevo', () => {
    let e = armar('contactor_bobina', 'contactor_na', 'contactor_bobina', 'contactor_na')
    // c4 es 13-14 de KM2; pasa a KM1, que ya tiene 13-14.
    e = renombrar(e, 'c4', 'km1')
    expect(e.componentes[3]).toMatchObject({ nombre: 'KM1', bornes: ['23', '24'] })
  })
})

describe('cables', () => {
  it('une bornes sin repetir y marca los conectados', () => {
    let e = armar('pulsador_na', 'contactor_bobina')
    ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' })
    const [igual, id] = cablear(e, { componente: 'c2', borne: 'A1' }, { componente: 'c1', borne: '14' })
    expect(id).toBeNull()
    expect(igual.cables).toHaveLength(1)
    expect([...conectados(e)]).toEqual(['c1:14', 'c2:A1'])
  })

  it('borrar un componente borra sus cables', () => {
    let e = armar('pulsador_na', 'contactor_bobina')
    ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' })
    e = borrar(e, 'c1')
    expect(e.componentes).toHaveLength(1)
    expect(e.cables).toHaveLength(0)
  })

  it('renumerar un contacto mueve sus cables al borne nuevo', () => {
    let e = armar('contactor_bobina', 'contactor_na', 'pulsador_na')
    ;[e] = cablear(e, { componente: 'c2', borne: '14' }, { componente: 'c3', borne: '13' })
    e = renumerar(e, 'c2', 4)
    expect(e.componentes[1].bornes).toEqual(['43', '44'])
    expect(e.cables[0].desde).toEqual({ componente: 'c2', borne: '44' })
  })

  it('rotar mueve los bornes y el cable es ortogonal', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'pulsador_na', 100, 100)
    e = rotar(e, 'c1')
    expect(posicionesBornes(e.componentes[0])).toEqual([
      { borne: '13', p: { x: 100, y: 100 } },
      { borne: '14', p: { x: 100 - 4 * G, y: 100 } },
    ])
    expect(ruta({ x: 0, y: 0 }, { x: 40, y: 80 })).toBe('M0 0V40H40V80')
  })
})
