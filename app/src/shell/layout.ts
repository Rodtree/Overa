import { createContext, useCallback, useContext, useEffect, useState } from 'react'

export const ANCHO_MIN = 240
export const ANCHO_MAX = 520

type EstadoPanel = { abierto: boolean; ancho: number }

/** Estado abierto/cerrado y ancho (o alto) de un panel, guardado en localStorage. */
export function usePanel(nombre: string, inicial: EstadoPanel, limites: [number, number] = [ANCHO_MIN, ANCHO_MAX]) {
  const clave = `overa.panel.v2.${nombre}`
  const [estado, setEstado] = useState<EstadoPanel>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(clave) ?? 'null') as Partial<EstadoPanel> | null
      return {
        abierto: typeof p?.abierto === 'boolean' ? p.abierto : inicial.abierto,
        ancho: typeof p?.ancho === 'number' ? p.ancho : inicial.ancho,
      }
    } catch {
      return inicial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify(estado))
    } catch {
      // Sin almacenamiento: no se recuerda, y listo.
    }
  }, [clave, estado])

  const [min, max] = limites
  const setAbierto = useCallback((abierto: boolean) => setEstado((e) => ({ ...e, abierto })), [])
  const alternar = useCallback(() => setEstado((e) => ({ ...e, abierto: !e.abierto })), [])
  const setAncho = useCallback((ancho: number) => setEstado((e) => ({ ...e, ancho: Math.min(max, Math.max(min, ancho)) })), [min, max])

  return { ...estado, setAbierto, alternar, setAncho }
}

export type ControlPanel = ReturnType<typeof usePanel>

export type Atajos = Partial<Record<'a' | 'p' | 's', () => void>>
export type Layout = { enfoque: boolean; alternarEnfoque: () => void; registrarAtajos: (a: Atajos) => void }

export const LayoutContext = createContext<Layout | null>(null)

export function useLayout() {
  const ctx = useContext(LayoutContext)
  if (!ctx) throw new Error('useLayout debe usarse dentro de LayoutProvider')
  return ctx
}
