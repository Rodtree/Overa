// Modo claro u oscuro. Sin elección guardada, sigue al sistema.
export type Tema = 'claro' | 'oscuro'

const CLAVE = 'overa.tema'

export function temaGuardado(): Tema | null {
  try {
    const t = localStorage.getItem(CLAVE)
    return t === 'claro' || t === 'oscuro' ? t : null
  } catch {
    return null
  }
}

export function temaDelSistema(): Tema {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro'
}

/** Aplica el tema a la página (atributo `data-tema` en <html>) y lo guarda. */
export function aplicarTema(t: Tema, guardar = true) {
  document.documentElement.dataset.tema = t
  if (!guardar) return
  try {
    localStorage.setItem(CLAVE, t)
  } catch {
    // Sin almacenamiento: dura hasta recargar.
  }
}
