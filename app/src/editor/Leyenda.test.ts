import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { EstadoSimulacion } from '../motor'
import { Leyenda } from './Leyenda'

const renderizar = (cables: { potenciales: string[] }[] | null) =>
  renderToStaticMarkup(
    createElement(Leyenda, {
      estado: cables === null ? null : ({ cables } as unknown as EstadoSimulacion),
    }),
  )

describe('Leyenda', () => {
  it('no muestra nada si no hay estado o si no hay cables', () => {
    expect(renderizar(null)).toBe('')
    expect(renderizar([])).toBe('')
    expect(renderizar([{ potenciales: [] }])).toBe('')
  })

  it('muestra una sola etiqueta por potencial aunque se repita en varios cables', () => {
    const html = renderizar([{ potenciales: ['L1'] }, { potenciales: ['L1'] }, { potenciales: ['N'] }])
    expect(html.match(/L1 \(R\) castaño/g)).toHaveLength(1)
    expect(html.match(/N celeste/g)).toHaveLength(1)
  })
})
