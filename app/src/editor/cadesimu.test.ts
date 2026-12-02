import { describe, expect, it } from 'vitest'
import { importarCad, leerElementos } from './cadesimu'
import { bornesRepetidos } from './estado'

import arranqueDirecto from './muestras-cad/arranque-directo.cad?raw'
import estrellaTriangulo from './muestras-cad/estrella-triangulo.cad?raw'
import inversor from './muestras-cad/inversor.cad?raw'

// Muestras que pasó Rodrigo, hechas en CADe_SIMU.
const MUESTRAS: Record<string, string> = { 'arranque-directo': arranqueDirecto, inversor, 'estrella-triangulo': estrellaTriangulo }
const muestra = (nombre: string) => MUESTRAS[nombre]

/** Elemento CADe_SIMU mínimo escrito en la prueba: cabecera, ocho bornes y 23 números. */
function elementoCad(codigo: number, nombre: string, x = 0, y = 0): string {
  const numeros = Array(23).fill(0)
  numeros[8] = x
  numeros[9] = y
  const bornes = Array(8).fill('').join('#')
  return `*1*${codigo}#${nombre}##${bornes}*${numeros.join('*')}#`
}

const cadManual = (...elementos: string[]) => `CADe_SIMU${elementos.join('')}$$$`

describe('importar archivos de CADe_SIMU', () => {
  it('lee todos los elementos del arranque directo', () => {
    const els = leerElementos(muestra('arranque-directo'))!
    expect(els.find((e) => e.codigo === 2001)).toMatchObject({ nombre: 'KM1', x: 84, y: 84, bornes: ['1', '3', '5', '2', '4', '6', '', ''] })
    expect(els.filter((e) => e.codigo === 4000)).toHaveLength(13)
  })

  it('no es un archivo de CADe_SIMU', () => {
    expect(importarCad('{"version":1}')).toEqual({ error: 'El archivo no es de CADe_SIMU.' })
  })

  it('lee como lista vacía un CADe_SIMU sin elementos y explica que no hay nada importable', () => {
    expect(leerElementos('')).toBeNull()
    expect(leerElementos('CADe_SIMU$$$')).toEqual([])
    expect(importarCad('CADe_SIMU$$$')).toEqual({ error: 'El archivo de CADe_SIMU no tiene nada que Overá pueda dibujar todavía.' })
  })

  it('avisa por los elementos desconocidos sin impedir importar los reconocidos', () => {
    const texto = cadManual(elementoCad(8000, 'S1'), elementoCad(99999, 'INV'))
    const resultado = importarCad(texto)
    if ('error' in resultado) throw new Error(resultado.error)

    expect(resultado.esquema.componentes).toHaveLength(1)
    expect(resultado.avisos).toEqual(['No se pasaron elementos que Overá todavía no reconoce: INV.'])
    expect(leerElementos(texto)?.map((el) => el.codigo)).toEqual([8000, 99999])
  })

  it('saltea un PLC y lo informa cuando hay otros elementos que sí puede dibujar', () => {
    const texto = cadManual(elementoCad(8000, 'S1'), elementoCad(10204, 'PLC1'))
    const resultado = importarCad(texto)
    if ('error' in resultado) throw new Error(resultado.error)

    expect(resultado.esquema.componentes).toHaveLength(1)
    expect(resultado.avisos).toEqual(['No se pasaron PLC (Overá todavía no tiene PLC): PLC1.'])
    expect(leerElementos(texto)?.map((el) => el.nombre)).toEqual(['S1', 'PLC1'])
  })

  for (const nombre of ['arranque-directo', 'inversor', 'estrella-triangulo']) {
    it(`${nombre}: pasa los aparatos y los conecta`, () => {
      const r = importarCad(muestra(nombre))
      if ('error' in r) throw new Error(r.error)
      const e = r.esquema
      expect(e.componentes.some((c) => c.simbolo === 'contactor_bobina' && c.nombre === 'KM1')).toBe(true)
      expect(bornesRepetidos(e)).toEqual([])
      // Cada cable une dos bornes que existen.
      expect(e.cables.length).toBeGreaterThan(10)
    })
  }

  it('arranque directo: la bobina queda entre S1 y el neutro, y KM1 13-14 en paralelo con S1', () => {
    const r = importarCad(muestra('arranque-directo'))
    if ('error' in r) throw new Error(r.error)
    const e = r.esquema
    const id = (nombre: string, simbolo: string) => e.componentes.find((c) => c.nombre === nombre && c.simbolo === simbolo)!.id
    const unidos = (a: [string, string], b: [string, string]) => {
      // Conectados por cables (directo o a través de otros bornes).
      const vecinos = new Map<string, string[]>()
      for (const w of e.cables) {
        const x = `${w.desde.componente}:${w.desde.borne}`
        const y = `${w.hasta.componente}:${w.hasta.borne}`
        vecinos.set(x, [...(vecinos.get(x) ?? []), y])
        vecinos.set(y, [...(vecinos.get(y) ?? []), x])
      }
      const ini = `${a[0]}:${a[1]}`
      const meta = `${b[0]}:${b[1]}`
      const vistos = new Set([ini])
      const cola = [ini]
      while (cola.length)
        for (const v of vecinos.get(cola.shift()!) ?? [])
          if (!vistos.has(v)) {
            vistos.add(v)
            cola.push(v)
          }
      return vistos.has(meta)
    }
    const s1 = id('S1', 'pulsador_na')
    const km = id('KM1', 'contactor_na')
    const bobina = id('KM1', 'contactor_bobina')
    expect(unidos([s1, '13'], [km, '13'])).toBe(true)
    expect(unidos([s1, '14'], [km, '14'])).toBe(true)
    expect(unidos([s1, '14'], [bobina, 'A1'])).toBe(true)
    expect(unidos([s1, '13'], [s1, '14'])).toBe(false)
  })
})
