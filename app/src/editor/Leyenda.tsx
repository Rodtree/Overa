import type { EstadoSimulacion } from '../motor'
import { clasePotencial } from './vivo'

const NOMBRES: Record<string, string> = {
  'pot-l1': 'L1 (R) castaño',
  'pot-l2': 'L2 (S) negro',
  'pot-l3': 'L3 (T) rojo',
  'pot-n': 'N celeste',
  'pot-pe': 'PE verde-amarillo',
  'pot-mas': '+ rojo con franja blanca',
  'pot-menos': '− azul oscuro',
  'pot-corto': 'Cortocircuito',
}

/** Colores de los cables con tensión en este momento (solo los que aparecen en el esquema). */
export function Leyenda({ estado }: { estado: EstadoSimulacion | null }) {
  const presentes = new Set((estado?.cables ?? []).map((w) => clasePotencial(w.potenciales as string[])).filter(Boolean))
  const clases = Object.keys(NOMBRES).filter((k) => presentes.has(k))
  if (!clases.length) return null
  return (
    <p className="leyenda" aria-label="Colores de los cables">
      {clases.map((k) => (
        <span key={k}>
          <i className={k} />
          {NOMBRES[k]}
        </span>
      ))}
    </p>
  )
}
