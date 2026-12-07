// Lo que el lienzo muestra y hace mientras corre la simulación.
import type { Accion, TipoComponente } from '../motor-pkg/motor.js'
import type { EstadoDispositivo } from './Dibujo'

/** Clase de un cable según sus potenciales: uno solo da su color; más de uno, cortocircuito. */
export function clasePotencial(potenciales: string[] | undefined): string {
  if (!potenciales?.length) return ''
  if (potenciales.length > 1) return 'pot-corto'
  return `pot-${potenciales[0].toLowerCase()}`
}

/**
 * Qué hace tocar un aparato durante la simulación, como en CADe_SIMU. `soltar` va al levantar el dedo
 * (solo los pulsadores). Devuelve null si el aparato no se acciona a mano (contactores, bobinas…).
 */
export type TipoAccionAparato = Exclude<Accion['tipo'], 'fijar_variable'>

export function accionAlTocar(
  tipo: TipoComponente,
  d: EstadoDispositivo,
  parte?: string,
  /** Sensor que responde a una variable: no se acciona a mano. */
  porVariable = false,
): { tocar: TipoAccionAparato; soltar?: TipoAccionAparato } | null {
  if (tipo === 'sensor' && porVariable) return null
  switch (tipo) {
    case 'pulsador_na':
    case 'pulsador_nc':
      return { tocar: 'presionar', soltar: 'soltar' }
    case 'pulsador_emergencia':
    case 'selector':
    case 'sensor':
    case 'conmutador':
    case 'conmutador_cruce':
      return { tocar: 'alternar' }
    case 'interruptor_diferencial':
    case 'interruptor_diferencial_termomagnetico':
      // El botón «T» simula una fuga a tierra; el resto del aparato es la palanca.
      if (parte === 'prueba') return { tocar: 'disparar' }
      return { tocar: d.disparado ? 'rearmar' : 'alternar' }
    case 'rele_termico':
    case 'fusible':
      return { tocar: d.disparado ? 'rearmar' : 'disparar' }
    case 'interruptor_termomagnetico':
    case 'guardamotor':
      return { tocar: d.disparado ? 'rearmar' : 'alternar' }
    default:
      return null
  }
}
