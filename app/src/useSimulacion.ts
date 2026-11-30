import { useCallback, useEffect, useRef, useState } from 'react'
import { cargarMotor, type Accion, type Esquema, type EstadoSimulacion } from './motor'
import type { Simulacion } from './motor-pkg/motor.js'

export type Carga =
  | { fase: 'cargando' }
  | { fase: 'listo'; version: string }
  | { fase: 'error'; mensaje: string }
  | { fase: 'esquema'; errores: string[] }

export interface Sim {
  carga: Carga
  estado: EstadoSimulacion | null
  velocidad: number
  setVelocidad: (v: number) => void
  accionar: (a: Accion) => void
  pasoAPaso: () => void
  reiniciar: () => void
  aviso: string | null
}

/**
 * Corre el motor sobre un esquema mientras `activa` sea verdadero. El lienzo y el panel de mando usan
 * la misma simulación: lo que se toca en uno se ve en el otro. Con `pausada` (pestaña oculta), el reloj no
 * avanza pero la simulación se conserva.
 */
export function useSimulacion(esquema: Esquema, activa = true, pausada = false): Sim {
  const [carga, setCarga] = useState<Carga>({ fase: 'cargando' })
  const [reinicios, setReinicios] = useState(0)
  const [estado, setEstado] = useState<EstadoSimulacion | null>(null)
  const [velocidad, setVelocidad] = useState(1)
  const [aviso, setAviso] = useState<string | null>(null)
  const sim = useRef<Simulacion | null>(null)
  const velocidadRef = useRef(velocidad)
  useEffect(() => {
    velocidadRef.current = velocidad
  }, [velocidad])

  // Crear la simulación del esquema.
  useEffect(() => {
    let cancelado = false
    if (!activa) {
      sim.current?.free()
      sim.current = null
      return
    }
    cargarMotor()
      .then((motor) => {
        if (cancelado) return
        sim.current?.free()
        sim.current = null
        try {
          sim.current = motor.simular(esquema)
        } catch (e) {
          setEstado(null)
          const texto = e instanceof Error ? e.message : String(e)
          setCarga({ fase: 'esquema', errores: texto.split('\n') })
          return
        }
        setEstado(sim.current.estado())
        setAviso(null)
        setCarga({ fase: 'listo', version: motor.version })
      })
      .catch((e: unknown) => setCarga({ fase: 'error', mensaje: String(e) }))
    return () => {
      cancelado = true
    }
  }, [esquema, reinicios, activa])

  useEffect(
    () => () => {
      sim.current?.free()
      sim.current = null
    },
    [],
  )

  // El tiempo de simulación avanza con el reloj real, escalado por la velocidad.
  useEffect(() => {
    if (!activa || pausada) return
    let ultimo = performance.now()
    let resto = 0
    let id = requestAnimationFrame(function cuadro(ahora) {
      const ms = (ahora - ultimo) * velocidadRef.current + resto
      ultimo = ahora
      const enteros = Math.floor(ms)
      resto = ms - enteros
      if (enteros > 0 && sim.current) setEstado(sim.current.avanzar(Math.min(enteros, 1000)))
      id = requestAnimationFrame(cuadro)
    })
    return () => cancelAnimationFrame(id)
  }, [activa, pausada])

  const accionar = useCallback((accion: Accion) => {
    if (!sim.current) return
    try {
      setEstado(sim.current.accionar(accion))
      setAviso(null)
    } catch (e) {
      setAviso(String(e))
    }
  }, [])

  const pasoAPaso = () => {
    const ms = sim.current?.msHastaProximoEvento()
    if (sim.current && ms !== undefined) setEstado(sim.current.avanzar(ms))
  }

  const reiniciar = useCallback(() => setReinicios((n) => n + 1), [])
  return { carga, estado: activa ? estado : null, velocidad, setVelocidad, accionar, pasoAPaso, reiniciar, aviso }
}
