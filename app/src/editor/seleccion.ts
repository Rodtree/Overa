import type { Grupo } from './estado'

export type Seleccion =
  | { tipo: 'componente' | 'cable'; id: string }
  | { tipo: 'grupo'; componentes: string[]; cables: string[] }
  | null

/** Componentes y cables de una selección, como listas. */
export function comoGrupo(s: Seleccion): Grupo {
  if (!s) return { componentes: [], cables: [] }
  if (s.tipo === 'grupo') return { componentes: s.componentes, cables: s.cables }
  return s.tipo === 'componente' ? { componentes: [s.id], cables: [] } : { componentes: [], cables: [s.id] }
}

/** La selección más simple para esos elementos: nada, uno solo o un grupo. */
export function seleccionDe(g: Grupo): Seleccion {
  const n = g.componentes.length + g.cables.length
  if (n === 0) return null
  if (n === 1) return g.componentes.length ? { tipo: 'componente', id: g.componentes[0] } : { tipo: 'cable', id: g.cables[0] }
  return { tipo: 'grupo', componentes: g.componentes, cables: g.cables }
}
