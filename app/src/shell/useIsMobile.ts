import { useEffect, useState } from 'react'

const CONSULTA = '(max-width: 767px)'

/** Verdadero en pantallas angostas (celular). */
export function useIsMobile() {
  const [movil, setMovil] = useState(() => window.matchMedia?.(CONSULTA).matches ?? false)
  useEffect(() => {
    const m = window.matchMedia?.(CONSULTA)
    if (!m) return
    const f = () => setMovil(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return movil
}
