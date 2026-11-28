import type { Resumen } from './motor'

/** Texto corto para mostrar el resultado de revisar un esquema. */
export function describirResumen(r: Resumen): string {
  const comp = `${r.cantidadComponentes} ${r.cantidadComponentes === 1 ? 'componente' : 'componentes'}`
  const cab = `${r.cantidadCables} ${r.cantidadCables === 1 ? 'cable' : 'cables'}`
  const estado =
    r.mensajes.length === 0
      ? 'sin problemas'
      : `${r.mensajes.length} ${r.mensajes.length === 1 ? 'problema' : 'problemas'}`
  return `${comp}, ${cab}: ${estado}`
}
