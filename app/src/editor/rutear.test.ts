import { describe, expect, it } from 'vitest'
import type { Esquema } from '../motor-pkg/motor.js'
import { agregar, cablear, cajaEnLienzo, esquemaVacio, mover, moverGrupo, posicionBorne, vertices } from './estado'
import { reacomodar, rutear } from './rutear'
import { G } from './simbolos'

/** Fusible en (x, y) cuadros; devuelve el esquema y su id. */
function fusible(e: Esquema, x: number, y: number): [Esquema, string] {
  return agregar(e, 'fusible', x * G, y * G)
}

/** Vértices del recorrido de un cable ya trazado. */
function recorrido(e: Esquema, id: string) {
  const w = e.cables.find((c) => c.id === id)!
  return vertices(posicionBorne(e, w.desde)!, w.puntos ?? [], posicionBorne(e, w.hasta)!)
}

/** ¿Algún tramo pasa por dentro de la caja de este componente? */
function pisa(e: Esquema, cableId: string, compId: string) {
  const k = cajaEnLienzo(e.componentes.find((c) => c.id === compId)!)
  const vs = recorrido(e, cableId)
  return vs.some((p, i) => {
    if (!i) return false
    const q = vs[i - 1]
    if (p.x === q.x) return p.x > k.x0 && p.x < k.x1 && Math.max(p.y, q.y) > k.y0 && Math.min(p.y, q.y) < k.y1
    return p.y > k.y0 && p.y < k.y1 && Math.max(p.x, q.x) > k.x0 && Math.min(p.x, q.x) < k.x1
  })
}

describe('rutear', () => {
  it('devuelve null si el componente o el borne de origen no existen', () => {
    const [e, a] = fusible(esquemaVacio(), 0, 0)
    expect(rutear(e, { componente: 'no-existe', borne: '1' }, { componente: a, borne: '1' })).toBeNull()
    expect(rutear(e, { componente: a, borne: 'no-existe' }, { componente: a, borne: '1' })).toBeNull()
  })

  it('rodea un símbolo que está en el medio', () => {
    let e = esquemaVacio()
    let a: string, b: string, m: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 0, 12)
    ;[e, m] = fusible(e, 0, 6) // justo en el camino recto
    const puntos = rutear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' })
    expect(puntos).not.toBeNull()
    let id: string | null
    ;[e, id] = cablear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' }, puntos!)
    expect(pisa(e, id!, m)).toBe(false)
  })

  it('sale y llega a cada borne en vertical, hacia afuera del símbolo', () => {
    let e = esquemaVacio()
    let a: string, b: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 6, 10)
    const puntos = rutear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' })!
    let id: string | null
    ;[e, id] = cablear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' }, puntos)
    const vs = recorrido(e, id!)
    // Primer tramo: baja desde el borne 2 (abajo del fusible). Último: baja hasta el borne 1 (arriba del otro).
    expect(vs[1].x).toBe(vs[0].x)
    expect(vs[1].y).toBeGreaterThan(vs[0].y)
    const n = vs.length
    expect(vs[n - 2].x).toBe(vs[n - 1].x)
    expect(vs[n - 2].y).toBeLessThan(vs[n - 1].y)
  })

  it('evita correr encima de otro cable si hay lugar', () => {
    let e = esquemaVacio()
    let a: string, b: string, c: string, d: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 0, 10)
    ;[e, c] = fusible(e, 2, 0)
    ;[e, d] = fusible(e, 2, 10)
    let w1: string | null
    ;[e, w1] = cablear(e, { componente: a, borne: '2' }, { componente: d, borne: '1' })
    const puntos = rutear(e, { componente: c, borne: '2' }, { componente: b, borne: '1' })!
    let w2: string | null
    ;[e, w2] = cablear(e, { componente: c, borne: '2' }, { componente: b, borne: '1' }, puntos)
    // Ningún tramo del segundo coincide en más de un punto con un tramo del primero.
    const tramos = (id: string) => {
      const vs = recorrido(e, id)
      const s = new Set<string>()
      for (let i = 1; i < vs.length; i++) {
        const [p, q] = [vs[i - 1], vs[i]]
        if (p.x === q.x) for (let y = Math.min(p.y, q.y); y < Math.max(p.y, q.y); y += G) s.add(`${p.x},${y}v`)
        else for (let x = Math.min(p.x, q.x); x < Math.max(p.x, q.x); x += G) s.add(`${x},${p.y}h`)
      }
      return s
    }
    const t1 = tramos(w1!)
    expect([...tramos(w2!)].filter((t) => t1.has(t))).toEqual([])
  })
})

describe('reacomodar', () => {
  it('al mover un componente, sus cables se vuelven a trazar sin pisar otros símbolos', () => {
    let e = esquemaVacio()
    let a: string, b: string, m: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 8, 12)
    ;[e, m] = fusible(e, 8, 6)
    let w: string | null
    ;[e, w] = cablear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' })
    // Se mueve B justo debajo de M: el cable recto pasaría por M.
    e = reacomodar(mover(e, b, 8 * G, 14 * G), [b])
    expect(pisa(e, w!, m)).toBe(false)
  })

  it('un componente que se suelta encima de un cable ajeno lo hace correr', () => {
    let e = esquemaVacio()
    let a: string, b: string, m: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 0, 12)
    ;[e, m] = fusible(e, 10, 6)
    let w: string | null
    ;[e, w] = cablear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' })
    e = reacomodar(mover(e, m, 0, 6 * G), [m])
    expect(pisa(e, w!, m)).toBe(false)
  })

  it('no toca los cables entre dos componentes que se mueven juntos', () => {
    let e = esquemaVacio()
    let a: string, b: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 4, 10)
    let w: string | null
    ;[e, w] = cablear(e, { componente: a, borne: '2' }, { componente: b, borne: '1' }, [{ x: 0, y: 6 * G }, { x: 4 * G, y: 6 * G }])
    const movido = moverGrupo(e, [a, b], 2 * G, 0)
    expect(reacomodar(movido, [a, b]).cables.find((c) => c.id === w)!.puntos).toEqual(movido.cables.find((c) => c.id === w)!.puntos)
  })
})

describe('rutear como el agua y el aceite', () => {
  it('no dobla sobre otro cable ni pasa por donde otro dobla', () => {
    let e = esquemaVacio()
    let a: string, b: string, c: string, d: string
    ;[e, a] = fusible(e, 0, 0)
    ;[e, b] = fusible(e, 0, 10)
    ;[e, c] = fusible(e, 2, 0)
    ;[e, d] = fusible(e, 2, 10)
    let w1: string | null
    ;[e, w1] = cablear(e, { componente: a, borne: '2' }, { componente: d, borne: '1' }, rutear(e, { componente: a, borne: '2' }, { componente: d, borne: '1' })!)
    let w2: string | null
    ;[e, w2] = cablear(e, { componente: c, borne: '2' }, { componente: b, borne: '1' }, rutear(e, { componente: c, borne: '2' }, { componente: b, borne: '1' })!)
    // Puntos de grilla por donde pasa cada cable.
    const puntos = (id: string) => {
      const vs = recorrido(e, id)
      const s = new Set<string>()
      for (let i = 1; i < vs.length; i++) {
        const [p, q] = [vs[i - 1], vs[i]]
        const n = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) / G
        for (let k = 0; k <= n; k++) s.add(`${p.x + (Math.sign(q.x - p.x) * k * G)},${p.y + Math.sign(q.y - p.y) * k * G}`)
      }
      return s
    }
    const esquinas = (id: string) => recorrido(e, id).slice(1, -1).map((p) => `${p.x},${p.y}`)
    const p1 = puntos(w1!)
    const p2 = puntos(w2!)
    expect(esquinas(w2!).filter((k) => p1.has(k))).toEqual([])
    expect(esquinas(w1!).filter((k) => p2.has(k))).toEqual([])
  })
})
