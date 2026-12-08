import { describe, expect, it } from 'vitest'
import {
  agregar,
  borrar,
  borrarCable,
  cablear,
  cambiarColorDibujo,
  cambiarParametros,
  conectados,
  esquemaVacio,
  leerEsquema,
  mover,
  posicionesBornes,
  renombrar,
  renumerar,
  rotar,
  ruta,
  dividirCable,
  enderezar,
  moverQuiebre,
  moverTramo,
  tramoCercano,
  posicionBorne,
  vertices,
  errorNombre,
  errorNumero,
  moverGrupo,
  borrarGrupo,
  cambiarContactoSensor,
  dentroDe,
  copiar,
  pegar,
  rotarGrupo,
  referencias,
  bornesRepetidos,
  avisoRepetidos,
} from './estado'
import { G, SIMBOLOS, girar, simbolo } from './simbolos'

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

  it('una bobina toma el nombre del contactor que todavía no tiene bobina', () => {
    const e = armar('contactor_polos', 'contactor_na', 'contactor_bobina', 'contactor_bobina')
    expect(e.componentes.map((c) => c.nombre)).toEqual(['KM1', 'KM1', 'KM1', 'KM2'])
  })

  it('NA siempre 13-14 y NC siempre 11-12, sin importar el orden; los repetidos siguen con 23-24 / 21-22', () => {
    const e = armar('contactor_bobina', 'contactor_na', 'contactor_nc', 'contactor_na', 'contactor_nc')
    expect(e.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['13', '14'], ['11', '12'], ['23', '24'], ['21', '22']])
    const f = armar('contactor_bobina', 'contactor_nc', 'contactor_na')
    expect(f.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['11', '12'], ['13', '14']])
  })

  it('el tercer NA de un contactor usa 33-34', () => {
    const e = armar('contactor_bobina', 'contactor_na', 'contactor_na', 'contactor_na')
    expect(e.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['13', '14'], ['23', '24'], ['33', '34']])
  })

  it('un décimo NA no repite número: va a un aparato nuevo', () => {
    const e = armar('contactor_bobina', ...Array(10).fill('contactor_na'))
    expect(e.componentes[9]).toMatchObject({ nombre: 'KM1', bornes: ['93', '94'] })
    expect(e.componentes[10]).toMatchObject({ nombre: 'KM2', bornes: ['13', '14'] })
  })

  it('los temporizados arrancan en 55-56 y 67-68', () => {
    const e = armar('tcon_bobina', 'tcon_na', 'tcon_nc')
    expect(e.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['67', '68'], ['55', '56']])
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

  it('renombrar un símbolo que no es contacto no cambia sus bornes', () => {
    let e = armar('contactor_bobina')
    e = renombrar(e, 'c1', 'KM_MODIFICADO')
    expect(e.componentes[0]).toMatchObject({ nombre: 'KM_MODIFICADO', bornes: ['A1', 'A2'] })
  })

  it('renombrar con texto vacío no cambia nada', () => {
    let e = armar('contactor_bobina')
    const antes = e.componentes[0]
    e = renombrar(e, 'c1', '')
    expect(e.componentes[0]).toEqual(antes)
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

  it('borrar un cable deja los componentes', () => {
    let e = armar('pulsador_na', 'contactor_bobina')
    let id: string | null
    ;[e, id] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' })
    e = borrarCable(e, id!)
    expect(e.cables).toHaveLength(0)
    expect(e.componentes).toHaveLength(2)
  })

  it('mover cambia la posición', () => {
    let e = armar('pulsador_na')
    e = mover(e, 'c1', 50, 60)
    expect(e.componentes[0]).toMatchObject({ x: 50, y: 60 })
  })

  it('cambiar parámetros guarda el objeto', () => {
    let e = armar('contactor_bobina')
    e = cambiarParametros(e, 'c1', { retardoMs: 2000 })
    expect(e.componentes[0].parametros).toEqual({ retardoMs: 2000 })
  })

  it('el color de dibujo se pone en varios, conserva los demás parámetros y se saca', () => {
    let e = armar('contactor_bobina', 'pulsador_na')
    e = cambiarParametros(e, 'c1', { retardoMs: 2000 })
    e = cambiarColorDibujo(e, ['c1', 'c2'], '#d6336c')
    expect(e.componentes[0].parametros).toEqual({ retardoMs: 2000, colorDibujo: '#d6336c' })
    expect(e.componentes[1].parametros).toEqual({ colorDibujo: '#d6336c' })
    e = cambiarColorDibujo(e, ['c1', 'c2'], undefined)
    expect(e.componentes[0].parametros).toEqual({ retardoMs: 2000 })
    expect(e.componentes[1].parametros).toBeUndefined()
  })

  it('ignora ids inexistentes al cambiar el color de dibujo', () => {
    const e = armar('contactor_bobina', 'pulsador_na')
    const resultado = cambiarColorDibujo(e, ['no-existe'], '#d6336c')
    expect(resultado.componentes).toEqual(e.componentes)
    expect(resultado.componentes[0]).toBe(e.componentes[0])
    expect(resultado.componentes[1]).toBe(e.componentes[1])
  })

  it('renumerar un contacto mueve sus cables al borne nuevo', () => {
    let e = armar('contactor_bobina', 'contactor_na', 'pulsador_na')
    ;[e] = cablear(e, { componente: 'c2', borne: '14' }, { componente: 'c3', borne: '13' })
    e = renumerar(e, 'c2', 4)
    expect(e.componentes[1].bornes).toEqual(['43', '44'])
    expect(e.cables[0].desde).toEqual({ componente: 'c2', borne: '44' })
  })

  it('ruta vertical devuelve segmentos rectos', () => {
    expect(ruta(vertices({ x: 0, y: 0 }, [], { x: 0, y: 80 }))).toBe('M0 0L0 80')
  })

  it('ruta horizontal devuelve segmentos rectos', () => {
    expect(ruta(vertices({ x: 0, y: 0 }, [], { x: 80, y: 0 }))).toBe('M0 0L80 0')
  })

  it('rotar mueve los bornes y el cable es ortogonal', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'pulsador_na', 100, 100)
    e = rotar(e, 'c1')
    expect(posicionesBornes(e.componentes[0])).toEqual([
      { borne: '13', p: { x: 100, y: 100 } },
      { borne: '14', p: { x: 100 - 4 * G, y: 100 } },
    ])
    expect(ruta(vertices({ x: 0, y: 0 }, [], { x: 40, y: 80 }))).toBe('M0 0L0 40L40 40L40 80')
  })
})

describe('renumerar', () => {
  it('renumerar a un número ocupado no cambia nada', () => {
    const e = armar('contactor_bobina', 'contactor_na', 'contactor_na')
    expect(renumerar(e, 'c3', 1)).toBe(e)
  })

  it('renumerar con un número inválido no cambia nada', () => {
    let e = armar('contactor_na')
    const bornesOriginales = e.componentes[0].bornes
    e = renumerar(e, 'c1', 0)
    expect(e.componentes[0].bornes).toEqual(bornesOriginales)
    e = renumerar(e, 'c1', 10)
    expect(e.componentes[0].bornes).toEqual(bornesOriginales)
    e = renumerar(e, 'c1', 2.5)
    expect(e.componentes[0].bornes).toEqual(bornesOriginales)
  })
})

describe('enclavamiento mecánico', () => {
  it('vincula las dos últimas bobinas de contactor', () => {
    let e = armar('contactor_bobina', 'contactor_bobina', 'enclavamiento')
    expect(e.componentes[2].parametros?.vincula).toEqual(['KM1', 'KM2'])
  })
})

describe('leer esquema', () => {
  it('lee un esquema válido', () => {
    const json = JSON.stringify({ version: 1, titulo: 'T', componentes: [], cables: [] })
    expect(leerEsquema(json)).toMatchObject({ version: 1, titulo: 'T', componentes: [], cables: [] })
  })

  it('devuelve null con texto inválido o null', () => {
    expect(leerEsquema(null)).toBeNull()
    expect(leerEsquema('no es json')).toBeNull()
  })

  it('devuelve null si faltan componentes o cables', () => {
    expect(leerEsquema(JSON.stringify({ version: 1, titulo: 'T' }))).toBeNull()
    expect(leerEsquema(JSON.stringify({ version: 1, componentes: [] }))).toBeNull()
    expect(leerEsquema(JSON.stringify({ version: 1, cables: [] }))).toBeNull()
  })
})

describe('quiebres y uniones', () => {
  it('con quiebres sale en vertical, sigue en horizontal y llega en vertical', () => {
    expect(vertices({ x: 0, y: 0 }, [{ x: 100, y: 40 }], { x: 200, y: 120 })).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 40 },
      { x: 100, y: 40 },
      { x: 200, y: 40 },
      { x: 200, y: 120 },
    ])
  })

  it('mover y enderezar un quiebre', () => {
    let e = armar('pulsador_na', 'contactor_bobina')
    ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' }, [{ x: 20, y: 120 }])
    e = moverQuiebre(e, 'w1', 0, { x: 40, y: 140 })
    expect(e.cables[0].puntos).toEqual([{ x: 40, y: 140 }])
    expect(enderezar(e, 'w1').cables[0].puntos).toBeUndefined()
  })

  describe('mover un tramo', () => {
    // Pulsador: 14 en (0, 80). Bobina: A1 en (200, 160). Sin quiebres: baja, cruza en y=120 y baja.
    const armarCable = () => {
      let e = esquemaVacio()
      ;[e] = agregar(e, 'pulsador_na', 0, 0)
      ;[e] = agregar(e, 'contactor_bobina', 200, 160)
      ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' })
      return e
    }
    const recorrido = (e: ReturnType<typeof esquemaVacio>) => {
      const w = e.cables[0]
      return vertices(posicionBorne(e, w.desde)!, w.puntos ?? [], posicionBorne(e, w.hasta)!)
    }

    it('encuentra el tramo más cercano', () => {
      const vs = recorrido(armarCable())
      expect(tramoCercano(vs, { x: 100, y: 125 })).toBe(1)
      expect(tramoCercano(vs, { x: 3, y: 90 })).toBe(0)
    })

    it('si el punto cae en la unión de dos tramos, elige el primero en el empate', () => {
      expect(tramoCercano([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], { x: 10, y: 0 })).toBe(0)
    })

    it('corre el tramo del medio sin tocar los demás', () => {
      const e = moverTramo(armarCable(), 'w1', 1, { x: 100, y: 140 })
      expect(recorrido(e)).toEqual([
        { x: 0, y: 80 },
        { x: 0, y: 140 },
        { x: 200, y: 140 },
        { x: 200, y: 160 },
      ])
    })

    it('el tramo que sale de un borne deja un tramito hasta el borne', () => {
      const e = moverTramo(armarCable(), 'w1', 0, { x: -40, y: 90 })
      expect(recorrido(e)).toEqual([
        { x: 0, y: 80 },
        { x: 0, y: 80 },
        { x: -40, y: 80 },
        { x: -40, y: 120 },
        { x: 200, y: 120 },
        { x: 200, y: 160 },
      ].filter((p, i, a) => !i || p.x !== a[i - 1].x || p.y !== a[i - 1].y))
      // Los bornes no se mueven.
      expect(recorrido(e)[0]).toEqual({ x: 0, y: 80 })
      expect(recorrido(e).at(-1)).toEqual({ x: 200, y: 160 })
    })

    it('si no se movió, devuelve el mismo esquema', () => {
      const e = armarCable()
      expect(moverTramo(e, 'w1', 1, { x: 60, y: 120 })).toBe(e)
    })

    it('ignora un cable inexistente o un índice de tramo fuera del recorrido', () => {
      const e = armarCable()
      expect(moverTramo(e, 'no-existe', 0, { x: -40, y: 90 })).toBe(e)
      expect(moverTramo(e, 'w1', -1, { x: -40, y: 90 })).toBe(e)
      expect(moverTramo(e, 'w1', 3, { x: -40, y: 90 })).toBe(e)
    })

    it('si queda derecho, se le sacan los quiebres', () => {
      let e = esquemaVacio()
      ;[e] = agregar(e, 'pulsador_na', 0, 0)
      ;[e] = agregar(e, 'contactor_bobina', 0, 160)
      ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' }, [{ x: 40, y: 100 }, { x: 40, y: 140 }])
      // Recorrido: (0,80) (0,100) (40,100) (40,140) (0,140) (0,160). El tramo vertical x=40 vuelve a x=0.
      e = moverTramo(e, 'w1', 2, { x: 0, y: 120 })
      expect(e.cables[0].puntos).toBeUndefined()
    })

    it('al mover el tramo que termina en un borne deja un tramo corto unido al borne', () => {
      const e = moverTramo(armarCable(), 'w1', 2, { x: 240, y: 150 })
      expect(recorrido(e)).toEqual([
        { x: 0, y: 80 },
        { x: 0, y: 120 },
        { x: 240, y: 120 },
        { x: 240, y: 160 },
        { x: 200, y: 160 },
      ])
    })
  })

  it('una unión parte el cable en dos sin mover el dibujo', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'pulsador_na', 0, 0) // 14 en (0, 80)
    ;[e] = agregar(e, 'contactor_bobina', 200, 160) // A1 en (200, 160)
    ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' })
    // Recorrido: (0,80) → (0,120) → (200,120) → (200,160). Se toca cerca de (97, 118).
    const [partido, union] = dividirCable(e, 'w1', { x: 97, y: 118 })
    expect(union).toBe('c3')
    expect(partido.componentes[2]).toMatchObject({ tipo: 'borne', nombre: 'X1', x: 100, y: 120, bornes: ['1'] })
    expect(partido.cables).toEqual([
      { id: 'w1', desde: { componente: 'c1', borne: '14' }, hasta: { componente: 'c3', borne: '1' }, puntos: [{ x: 0, y: 120 }] },
      { id: 'w2', desde: { componente: 'c3', borne: '1' }, hasta: { componente: 'c2', borne: 'A1' }, puntos: [{ x: 200, y: 120 }] },
    ])
  })

  it('cada unión tiene su propia designación', () => {
    const e = armar('union', 'union')
    expect(e.componentes.map((c) => c.nombre)).toEqual(['X1', 'X2'])
  })
})

describe('arreglos de la revisión del bloque 4', () => {
  it('renombrar un contacto lleva sus cables a los bornes nuevos', () => {
    // c4 es el 13-14 de KM2; al pasar a KM1 (que ya tiene 13-14) queda 23-24 y el cable lo sigue.
    let e = armar('contactor_bobina', 'contactor_na', 'contactor_bobina', 'contactor_na', 'pulsador_na')
    ;[e] = cablear(e, { componente: 'c4', borne: '14' }, { componente: 'c5', borne: '13' })
    e = renombrar(e, 'c4', 'KM1')
    expect(e.componentes[3].bornes).toEqual(['23', '24'])
    expect(e.cables[0].desde).toEqual({ componente: 'c4', borne: '24' })
  })

  it('no deja renombrar a una designación de otro tipo de aparato', () => {
    const e = armar('pulsador_na', 'contactor_bobina')
    expect(renombrar(e, 'c2', 'S1')).toBe(e)
    expect(errorNombre(e, 'c2', 's1')).toMatch(/S1 ya es otro aparato/)
    expect(errorNombre(e, 'c2', '  ')).toMatch(/vacía/)
  })

  it('no deja repetir el número de contacto en el mismo aparato', () => {
    const e = armar('contactor_bobina', 'contactor_na', 'contactor_na')
    expect(renumerar(e, 'c3', 1)).toBe(e)
    expect(errorNumero(e, 'c3', '1')).toMatch(/KM1 ya tiene un contacto con el borne 13/)
    expect(errorNumero(e, 'c3', '0')).toMatch(/del 1 al 9/)
  })

  it('los enclavamientos siguen al contactor renombrado y se vacían si se borra', () => {
    let e = armar('contactor_bobina', 'contactor_bobina', 'enclavamiento')
    e = renombrar(e, 'c2', 'KM5')
    expect(e.componentes[2].parametros?.vincula).toEqual(['KM1', 'KM5'])
    e = borrar(e, 'c1')
    expect(e.componentes[1].parametros?.vincula).toEqual(['', 'KM5'])
  })

  it('no crea cables hacia componentes que no existen', () => {
    const e = armar('pulsador_na')
    expect(cablear(e, { componente: 'c1', borne: '13' }, { componente: 'c9', borne: 'A1' })[1]).toBeNull()
  })

  it('los polos del térmico toman el nombre del contacto 95-96 dibujado antes', () => {
    const e = armar('termico_nc', 'termico_polos')
    expect(e.componentes.map((c) => c.nombre)).toEqual(['F1', 'F1'])
  })
})

describe('selección de varios', () => {
  const armado = () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'pulsador_na', 0, 0)
    ;[e] = agregar(e, 'contactor_bobina', 100, 0)
    ;[e] = agregar(e, 'piloto', 400, 0)
    ;[e] = cablear(e, { componente: 'c1', borne: '14' }, { componente: 'c2', borne: 'A1' }, [{ x: 40, y: 120 }])
    ;[e] = cablear(e, { componente: 'c2', borne: 'A2' }, { componente: 'c3', borne: 'X1' }, [{ x: 300, y: 120 }])
    return e
  }

  it('el rectángulo toma los componentes enteros y los cables entre ellos', () => {
    expect(dentroDe(armado(), { x0: -40, y0: -20, x1: 140, y1: 100 })).toEqual({ componentes: ['c1', 'c2'], cables: ['w1'] })
  })

  it('mover el grupo lleva los quiebres de sus cables internos, no los de afuera', () => {
    const e = moverGrupo(armado(), ['c1', 'c2'], 20, 40)
    expect(e.componentes.map((c) => [c.x, c.y])).toEqual([
      [20, 40],
      [120, 40],
      [400, 0],
    ])
    expect(e.cables[0].puntos).toEqual([{ x: 60, y: 160 }])
    expect(e.cables[1].puntos).toEqual([{ x: 300, y: 120 }])
  })

  it('borrar el grupo borra sus componentes y cables', () => {
    const e = borrarGrupo(armado(), { componentes: ['c1', 'c2'], cables: [] })
    expect(e.componentes.map((c) => c.id)).toEqual(['c3'])
    expect(e.cables).toEqual([])
  })
})

describe('copiar, pegar y rotar grupos', () => {
  it('pegar un contactor con su contacto crea KM2 con los mismos bornes y sus cables', () => {
    let e = armar('pulsador_na', 'contactor_bobina', 'contactor_na')
    ;[e] = cablear(e, { componente: 'c3', borne: '14' }, { componente: 'c2', borne: 'A1' })
    const [pegado, ids] = pegar(e, copiar(e, ['c1', 'c2', 'c3']), 40, 0)
    expect(ids).toEqual(['c4', 'c5', 'c6'])
    expect(pegado.componentes.slice(3).map((c) => [c.nombre, c.bornes, c.x])).toEqual([
      ['S2', ['13', '14'], 40],
      ['KM2', ['A1', 'A2'], 40],
      ['KM2', ['13', '14'], 40],
    ])
    expect(pegado.cables[1]).toMatchObject({ desde: { componente: 'c6', borne: '14' }, hasta: { componente: 'c5', borne: 'A1' } })
  })

  it('pegar solo un contacto lo deja en el mismo aparato con el próximo número', () => {
    const e = armar('contactor_bobina', 'contactor_na')
    const [pegado] = pegar(e, copiar(e, ['c2']), 40, 0)
    expect(pegado.componentes[2]).toMatchObject({ nombre: 'KM1', bornes: ['23', '24'] })
  })

  it('rotar un grupo gira las posiciones alrededor del centro', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'pulsador_na', 0, 0)
    ;[e] = agregar(e, 'pulsador_na', 80, 0)
    e = rotarGrupo(e, ['c1', 'c2'])
    expect(e.componentes.map((c) => [c.x, c.y, c.rotacion])).toEqual([
      [40, -40, 90],
      [40, 40, 90],
    ])
  })
})

describe('referencias cruzadas', () => {
  it('la bobina lista los polos y los contactos de su aparato', () => {
    const e = armar('contactor_bobina', 'contactor_polos', 'contactor_nc', 'contactor_na', 'contactor_na')
    const bobina = e.componentes[0].id
    expect(referencias(e, bobina)).toEqual(['1-2 3-4 5-6', 'NA 13-14 23-24', 'NC 11-12'])
  })

  it('no mezcla aparatos ni da referencias a un contacto', () => {
    const e = armar('contactor_bobina', 'contactor_na', 'contactor_bobina')
    expect(referencias(e, e.componentes[0].id)).toEqual(['NA 13-14'])
    expect(referencias(e, e.componentes[2].id)).toEqual([])
    expect(referencias(e, e.componentes[1].id)).toEqual([])
  })

  it('la bobina temporizada lista sus contactos NA y NC', () => {
    const e = armar('tcon_bobina', 'tcon_nc', 'tcon_na')
    expect(referencias(e, e.componentes[0].id)).toEqual(['NA 67-68', 'NC 55-56'])
  })
})

describe('bornesRepetidos', () => {
  it('avisa cuando los polos de un contactor se dibujan dos veces', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'contactor_polos', 0, 0)
    const [e2, id2] = agregar(e, 'contactor_polos', 200, 0)
    e = renombrar(e2, id2, e2.componentes[0].nombre)
    const r = bornesRepetidos(e)
    expect(r).toHaveLength(1)
    expect(r[0].bornes).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(r[0].ids).toHaveLength(2)
    expect(avisoRepetidos(r[0])).toContain('1-2 3-4 5-6')
  })

  it('no avisa por un NA y un NC del mismo contactor', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'contactor_bobina', 0, 0)
    ;[e] = agregar(e, 'contactor_na', 100, 0)
    ;[e] = agregar(e, 'contactor_nc', 200, 0)
    expect(bornesRepetidos(e)).toEqual([])
  })

  it('avisa por dos 95-96 del mismo relé térmico', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'termico_nc', 0, 0)
    const [e2, id2] = agregar(e, 'termico_nc', 100, 0)
    e = renombrar(e2, id2, e2.componentes[0].nombre)
    const r = bornesRepetidos(e)
    expect(r.map((x) => x.bornes)).toEqual([['95', '96']])
    expect(avisoRepetidos(r[0])).toContain('95-96')
  })
})

describe('polos y conmutadores del bloque 9', () => {
  it('los polos tienen los bornes de su cantidad de polos', () => {
    const bornes = (id: string) => {
      const [e] = agregar(esquemaVacio(), id, 0, 0)
      return e.componentes[0].bornes
    }
    expect(bornes('termomagnetica_1p')).toEqual(['1', '2'])
    expect(bornes('termomagnetica_2p')).toEqual(['1', '2', '3', '4'])
    expect(bornes('termomagnetica_4p')).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    expect(bornes('fusible_4p')).toHaveLength(8)
    expect(bornes('diferencial_2p')).toEqual(['1', '2', '3', '4'])
    expect(bornes('contactor_polos_4p')).toHaveLength(8)
  })

  it('los contactos de un conmutador toman 13-14, 23-24 y 33-34 con la misma designación', () => {
    let e = esquemaVacio()
    for (let i = 0; i < 3; i++) [e] = agregar(e, 'conmutador_na', i * 100, 0)
    expect(new Set(e.componentes.map((c) => c.nombre)).size).toBe(1)
    expect(e.componentes.map((c) => c.bornes)).toEqual([
      ['13', '14'],
      ['23', '24'],
      ['33', '34'],
    ])
  })

  it('el conmutador de cruce tiene cuatro bornes', () => {
    const [e] = agregar(esquemaVacio(), 'conmutador_cruce', 0, 0)
    expect(e.componentes[0].tipo).toBe('conmutador_cruce')
    expect(e.componentes[0].bornes).toEqual(['1', '2', '3', '4'])
  })
})


describe('contactos genéricos enlazados por nombre', () => {
  it('un contacto nuevo se enlaza con el último aparato y toma 13-14', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'contactor_bobina', 0, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 100, 0)
    const [bobina, contacto] = e.componentes
    expect(contacto.tipo).toBe('contacto')
    expect(contacto.nombre).toBe(bobina.nombre)
    expect(contacto.bornes).toEqual(['13', '14'])
  })

  it('los de varios polos toman una serie de números libres', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'contactor_bobina', 0, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 100, 0)
    ;[e] = agregar(e, 'contacto_nc_2p', 200, 0)
    ;[e] = agregar(e, 'contacto_na_3p', 300, 0)
    expect(e.componentes.map((c) => c.bornes)).toEqual([['A1', 'A2'], ['13', '14'], ['11', '12', '21', '22'], ['23', '24', '33', '34', '43', '44']])
  })

  it('sobre un relé térmico usa 95-96 y 97-98', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'termico_polos', 0, 0)
    ;[e] = agregar(e, 'contacto_nc_1p', 100, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 200, 0)
    expect(e.componentes.slice(1).map((c) => c.bornes)).toEqual([['95', '96'], ['97', '98']])
  })

  it('sobre un temporizador usa 55-56 y 67-68', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'tcon_bobina', 0, 0)
    ;[e] = agregar(e, 'contacto_nc_1p', 100, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 200, 0)
    expect(e.componentes.slice(1).map((c) => c.bornes)).toEqual([['55', '56'], ['67', '68']])
  })

  it('un contacto puede llevar el nombre de cualquier aparato y se renumera', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'sensor_presion', 0, 0)
    const sensor = e.componentes[0]
    ;[e] = agregar(e, 'contactor_bobina', 100, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 200, 0)
    const contacto = e.componentes[2]
    expect(errorNombre(e, contacto.id, sensor.nombre)).toBeNull()
    e = renombrar(e, contacto.id, sensor.nombre)
    expect(e.componentes[2].nombre).toBe(sensor.nombre)
  })

  it('el cuerpo de un sensor no tiene bornes', () => {
    const [e] = agregar(esquemaVacio(), 'sensor_fc', 0, 0)
    expect(e.componentes[0].tipo).toBe('sensor')
    expect(e.componentes[0].bornes ?? []).toEqual([])
  })

  it('los símbolos viejos de contactos siguen existiendo pero no están en la paleta', () => {
    expect(simbolo('sensor_fc_nc')?.oculto).toBe(true)
    expect(simbolo('contactor_na')?.oculto).toBe(true)
    expect(simbolo('contacto_na_1p')?.oculto).toBeFalsy()
  })

  it('un sensor se cablea solo, con su contacto adentro, y pasa de NA a NC en las propiedades', () => {
    let [e, id] = agregar(esquemaVacio(), 'sensor_presion_na', 0, 0)
    expect(e.componentes[0].bornes).toEqual(['13', '14'])
    e = cambiarContactoSensor(e, id, true)
    expect(e.componentes[0].simbolo).toBe('sensor_presion_nc')
    expect(e.componentes[0].bornes).toEqual(['11', '12'])
    e = cambiarContactoSensor(e, id, false)
    expect(e.componentes[0].bornes).toEqual(['13', '14'])
  })

  it('en la paleta hay un solo símbolo por sensor', () => {
    const visibles = SIMBOLOS.filter((d) => d.tipo === 'sensor' && !d.oculto)
    expect(visibles.map((d) => d.rotulo)).toContain('Presostato')
    expect(visibles.length).toBe(8)
  })
})

describe('temporizadores y contador del bloque 10', () => {
  it('los contactos de un temporizador nuevo toman 55-56 y 67-68', () => {
    for (const id of ['tcd_bobina', 'tpc_bobina', 'tpd_bobina', 'tint_bobina', 'tyd_bobina']) {
      let e = esquemaVacio()
      ;[e] = agregar(e, id, 0, 0)
      ;[e] = agregar(e, 'contacto_nc_1p', 100, 0)
      ;[e] = agregar(e, 'contacto_na_1p', 200, 0)
      expect(e.componentes.slice(1).map((c) => c.bornes), id).toEqual([['55', '56'], ['67', '68']])
    }
  })

  it('el contador tiene los bornes A1 A2 R1 R2 y sus contactos son 13-14 y 11-12', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'contador_bobina', 0, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 100, 0)
    ;[e] = agregar(e, 'contacto_nc_1p', 200, 0)
    expect(e.componentes[0].bornes).toEqual(['A1', 'A2', 'R1', 'R2'])
    expect(e.componentes[0].tipo).toBe('contador')
    expect(e.componentes.slice(1).map((c) => c.bornes)).toEqual([['13', '14'], ['11', '12']])
  })

  it('el relé de impulsos se arma como un relé común', () => {
    let e = esquemaVacio()
    ;[e] = agregar(e, 'rele_impulsos_bobina', 0, 0)
    ;[e] = agregar(e, 'contacto_na_1p', 100, 0)
    expect(e.componentes[0].tipo).toBe('rele_impulso')
    expect(e.componentes[1].bornes).toEqual(['13', '14'])
  })

  it('los relés de fase tienen L1, L2 y L3 y sus contactos genéricos toman su designación', () => {
    for (const [id, tipo, prefijo] of [
      ['rele_falta_fase', 'rele_falta_fase', 'KF'],
      ['rele_secuencia_fase', 'rele_secuencia_fase', 'KS'],
    ] as const) {
      let e = esquemaVacio()
      ;[e] = agregar(e, id, 0, 0)
      ;[e] = agregar(e, 'contacto_na_1p', 100, 0)
      ;[e] = agregar(e, 'contacto_nc_1p', 200, 0)
      expect(e.componentes[0].tipo).toBe(tipo)
      expect(e.componentes[0].bornes).toEqual(['L1', 'L2', 'L3'])
      expect(e.componentes[0].nombre.startsWith(prefijo)).toBe(true)
      expect(e.componentes[1].nombre).toBe(e.componentes[0].nombre)
      expect(e.componentes[1].bornes).toEqual(['13', '14'])
      expect(e.componentes[2].bornes).toEqual(['11', '12'])
    }
  })

  it('los tiempos nuevos se guardan en los parámetros', () => {
    let [e, id] = agregar(esquemaVacio(), 'tint_bobina', 0, 0)
    e = cambiarParametros(e, id, { retardoMs: 500, retardo2Ms: 300 })
    expect(e.componentes[0].parametros).toEqual({ retardoMs: 500, retardo2Ms: 300 })
  })
})

describe('bloques funcionales con entrada y salida', () => {
  it('cada bloque tiene entrada E y salida S, y el contador además R', () => {
    for (const id of ['bloque_ton', 'bloque_tof', 'bloque_tonof', 'bloque_tpc', 'bloque_tpd', 'bloque_tint', 'bloque_imp']) {
      const [e] = agregar(esquemaVacio(), id, 0, 0)
      expect(e.componentes[0].bornes, id).toEqual(['E', 'S'])
    }
    const [c] = agregar(esquemaVacio(), 'bloque_contador', 0, 0)
    expect(c.componentes[0].tipo).toBe('contador')
    expect(c.componentes[0].bornes).toEqual(['E', 'R', 'S'])
  })

  it('el bloque tiene sus bornes en los lados: E a la izquierda y S a la derecha', () => {
    const [e, id] = agregar(esquemaVacio(), 'bloque_ton', 0, 0)
    const pos = posicionesBornes(e.componentes.find((c) => c.id === id)!)
    expect(pos[0].p.x).toBeLessThan(pos[1].p.x)
    expect(pos[0].p.y).toBe(pos[1].p.y)
  })
})
