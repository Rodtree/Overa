import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LayoutContext, type Atajos, type Layout } from './layout'

/** Modo enfoque (Tab) y atajos A / P / S para abrir y cerrar paneles. Solo actúan con `activo`. */
export function LayoutProvider({ activo, children }: { activo: boolean; children: ReactNode }) {
  const [enfoque, setEnfoque] = useState(false)
  const atajos = useRef<Atajos>({})

  useEffect(() => {
    if (!activo) return
    const tecla = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'SUMMARY'].includes(el.tagName))) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Tab') {
        e.preventDefault()
        setEnfoque((v) => !v)
        return
      }
      const k = e.key.toLowerCase()
      if (k === 'a' || k === 'p' || k === 's') {
        const f = atajos.current[k]
        if (f) {
          e.preventDefault()
          setEnfoque(false)
          f()
        }
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [activo])

  const valor = useMemo<Layout>(
    () => ({
      enfoque,
      alternarEnfoque: () => setEnfoque((v) => !v),
      registrarAtajos: (a) => {
        atajos.current = a
      },
    }),
    [enfoque],
  )

  return <LayoutContext.Provider value={valor}>{children}</LayoutContext.Provider>
}

