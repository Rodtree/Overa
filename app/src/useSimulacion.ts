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
  /** Tiempo de simulación para mostrar. Es una referencia: leerla no redibuja nada (ver `Reloj`). */
  reloj: { readonly current: number }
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
  const [estado, setEstadoCrudo] = useState<EstadoSimulacion | null>(null)
  const reloj = useRef(0)
  const claveRef = useRef('')
  const baseRef = useRef(0) // tiempo del motor en el último estado pedido
  const corriendoRef = useRef(false) // hay un temporizador contando: se avanza más seguido para que el tiempo se vea fluido
  // Solo se redibuja cuando cambia algo que se ve (no por el paso del reloj; el tiempo interno de los
  // temporizadores sí se ve, así que `transcurridoMs` cuenta).
  const setEstado = useCallback((e: EstadoSimulacion | null) => {
    if (e) {
      baseRef.current = e.tiempoMs
      reloj.current = e.tiempoMs
      corriendoRef.current = e.dispositivos.some((d) => d.progreso !== undefined)
    }
    const clave = e ? JSON.stringify(e, (k, v) => (k === 'tiempoMs' || k === 'progreso' ? undefined : v)) : ''
    if (e && clave === claveRef.current) return
    claveRef.current = clave
    setEstadoCrudo(e)
  }, [])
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
  }, [esquema, reinicios, activa, setEstado])

  useEffect(
    () => () => {
      sim.current?.free()
      sim.current = null
    },
    [],
  )

  // El tiempo de simulación avanza con el reloj real, escalado por la velocidad. Al motor se le pide avanzar
  // solo cuando llega su próximo evento (o cada 250 ms de simulación, para no atrasarse): así no se arma y
  // se copia el estado entero en cada cuadro.
  useEffect(() => {
    if (!activa || pausada) return
    let ultimo = performance.now()
    let resto = 0
    let pendiente = 0
    let id = requestAnimationFrame(function cuadro(ahora) {
      const ms = (ahora - ultimo) * velocidadRef.current + resto
      ultimo = ahora
      const enteros = Math.floor(ms)
      resto = ms - enteros
      const s = sim.current
      if (enteros > 0 && s) {
        pendiente = Math.min(pendiente + enteros, 1000)
        const proximo = s.msHastaProximoEvento()
        if ((proximo !== undefined && pendiente >= proximo) || pendiente >= (corriendoRef.current ? 100 : 250)) {
          setEstado(s.avanzar(pendiente))
          pendiente = 0
        } else reloj.current = baseRef.current + pendiente
      }
      id = requestAnimationFrame(cuadro)
    })
    return () => cancelAnimationFrame(id)
  }, [activa, pausada, setEstado])

  const accionar = useCallback((accion: Accion) => {
    if (!sim.current) return
    try {
      setEstado(sim.current.accionar(accion))
      setAviso(null)
    } catch (e) {
      setAviso(String(e))
    }
  }, [setEstado])

  const pasoAPaso = () => {
    const ms = sim.current?.msHastaProximoEvento()
    if (sim.current && ms !== undefined) setEstado(sim.current.avanzar(ms))
  }

  const reiniciar = useCallback(() => setReinicios((n) => n + 1), [])
  return { carga, estado: activa ? estado : null, reloj, velocidad, setVelocidad, accionar, pasoAPaso, reiniciar, aviso }
}
