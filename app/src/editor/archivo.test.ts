import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Esquema } from '../motor-pkg/motor.js'
import {
  aTexto,
  borrarGuardado,
  esquemaDelLink,
  guardarEnNavegador,
  leerArchivo,
  linkDe,
  listarGuardados,
  nombreArchivo,
} from './archivo'

const esquema = (titulo = 'Circuito'): Esquema => ({ version: 1, titulo, componentes: [], cables: [] })

const datos = new Map<string, string>()
const almacenamiento = {
  getItem: vi.fn((clave: string) => datos.get(clave) ?? null),
  setItem: vi.fn((clave: string, valor: string) => datos.set(clave, valor)),
  removeItem: vi.fn((clave: string) => datos.delete(clave)),
  clear: vi.fn(() => datos.clear()),
}

beforeEach(() => {
  datos.clear()
  vi.stubGlobal('localStorage', almacenamiento)
})

afterEach(() => vi.unstubAllGlobals())

describe('archivos de Overá', () => {
  it('normaliza tildes y símbolos, y usa un nombre de respaldo si el título queda vacío', () => {
    expect(nombreArchivo('  Arranque áéíóú: +/Δ  ')).toBe('Arranque-aeiou.ovc')
    expect(nombreArchivo('   ')).toBe('esquema.ovc')
    expect(nombreArchivo(undefined)).toBe('esquema.ovc')
  })

  it('limita el título largo a 60 caracteres antes de agregar la extensión', () => {
    const nombre = nombreArchivo('x'.repeat(80))
    expect(nombre).toBe(`${'x'.repeat(60)}.ovc`)
    expect(nombre).toHaveLength(64)
  })

  it('devuelve errores claros ante JSON roto, versión futura o campos obligatorios ausentes', () => {
    expect(leerArchivo('{')).toMatchObject({ error: expect.stringContaining('dañado') })
    expect(leerArchivo(JSON.stringify({ version: 2, titulo: 'Futuro', componentes: [], cables: [] }))).toMatchObject({
      error: expect.stringContaining('versión más nueva'),
    })
    expect(leerArchivo(JSON.stringify({ version: 1, titulo: 'Incompleto', cables: [] }))).toMatchObject({
      error: expect.stringContaining('faltan los componentes o los cables'),
    })
  })

  it('admite un esquema válido sin componentes y hace ida y vuelta con aTexto', () => {
    const original = esquema('Vacío')
    const texto = aTexto(original)
    expect(texto).toBe(`${JSON.stringify(original, null, 2)}\n`)
    expect(leerArchivo(texto)).toEqual({ esquema: original })
  })
})

describe('esquemas guardados en el navegador', () => {
  it('reemplaza por título, lista el más nuevo primero y permite borrarlo', () => {
    const anterior = esquema('Circuito')
    const otro = esquema('Otro')
    const nuevo = esquema(' Circuito ')

    expect(guardarEnNavegador(anterior, 10)).toBe(true)
    expect(guardarEnNavegador(otro, 20)).toBe(true)
    expect(guardarEnNavegador(nuevo, 30)).toBe(true)
    expect(listarGuardados()).toEqual([
      { titulo: 'Circuito', fecha: 30, esquema: nuevo },
      { titulo: 'Otro', fecha: 20, esquema: otro },
    ])

    expect(borrarGuardado('Circuito')).toBe(true)
    expect(listarGuardados()).toEqual([{ titulo: 'Otro', fecha: 20, esquema: otro }])
  })
})

describe('links para compartir', () => {
  it('genera un link sin el hash anterior y recupera el mismo esquema', async () => {
    const original = esquema('Arranque')
    const link = await linkDe(original, 'https://overa.test/?origen=prueba#anterior')
    expect(link.startsWith('https://overa.test/?origen=prueba#e=')).toBe(true)
    expect(await esquemaDelLink(link.slice(link.indexOf('#')))).toEqual({ esquema: original })
    expect(await esquemaDelLink('#otra-cosa')).toBeNull()
  })

  it('devuelve un error si el link está dañado', async () => {
    expect(await esquemaDelLink('#e=%%%')).toMatchObject({ error: expect.stringContaining('incompleto o dañado') })
  })
})
