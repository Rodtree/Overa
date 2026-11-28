import { useEffect, useRef, useState } from 'react'
import ejemplo from './ejemplos/arranque-directo.json'
import { cargarMotor, type Accion, type Esquema, type EstadoSimulacion } from './motor'
import type { Simulacion } from './motor-pkg/motor.js'

type Carga =
  | { fase: 'cargando' }
  | { fase: 'listo'; version: string }
  | { fase: 'error'; mensaje: string }

export default function App() {
  const [carga, setCarga] = useState<Carga>({ fase: 'cargando' })
  const [estado, setEstado] = useState<EstadoSimulacion | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const sim = useRef<Simulacion | null>(null)

  useEffect(() => {
    cargarMotor()
      .then((motor) => {
        sim.current = motor.simular(ejemplo as Esquema)
        setEstado(sim.current.estado())
        setCarga({ fase: 'listo', version: motor.version })
      })
      .catch((e: unknown) => setCarga({ fase: 'error', mensaje: String(e) }))
    return () => sim.current?.free()
  }, [])

  const accionar = (accion: Accion) => {
    if (!sim.current) return
    try {
      setEstado(sim.current.accionar(accion))
      setAviso(null)
    } catch (e) {
      setAviso(String(e))
    }
  }

  const disp = (nombre: string) => estado?.dispositivos.find((d) => d.nombre === nombre)

  return (
    <main>
      <h1>Overá</h1>
      <p className="sub">Bloque 1 · arranque directo simulado por el motor en Rust</p>

      {carga.fase === 'cargando' && <p>Cargando motor…</p>}
      {carga.fase === 'error' && (
        <p className="error" data-testid="error">
          No se pudo cargar el motor: {carga.mensaje}
        </p>
      )}

      {carga.fase === 'listo' && estado && (
        <section data-testid="resultado">
          <p className="sub">Motor v{carga.version}</p>

          <h2>Mando</h2>
          <div className="fila">
            <Pulsador
              nombre="S1"
              rotulo="S1 · marcha (NA)"
              apretado={disp('S1')?.activo ?? false}
              accionar={accionar}
            />
            <Pulsador
              nombre="S0"
              rotulo="S0 · parada (NC)"
              apretado={disp('S0')?.activo ?? false}
              accionar={accionar}
            />
          </div>

          <h2>Protecciones</h2>
          <div className="fila">
            <Proteccion nombre="F1" rotulo="F1 · relé térmico" disparado={disp('F1')?.disparado ?? false} accionar={accionar} />
            <Proteccion nombre="F2" rotulo="F2 · fusible de mando" disparado={disp('F2')?.disparado ?? false} accionar={accionar} />
          </div>

          <h2>Estado</h2>
          <div className="fila">
            <Indicador rotulo="KM1 · contactor" encendido={disp('KM1')?.energizado ?? false} texto={disp('KM1')?.activo ? 'atraído' : 'en reposo'} />
            <Indicador rotulo="H1 · marcha" encendido={disp('H1')?.energizado ?? false} color="verde" />
            <Indicador rotulo="H2 · falla térmico" encendido={disp('H2')?.energizado ?? false} color="rojo" />
          </div>

          {estado.mensajesFallas.map((m) => (
            <p key={m} className="error">
              {m}
            </p>
          ))}
          {estado.mensajesAdvertencias.map((m) => (
            <p key={m} className="sub">
              {m}
            </p>
          ))}
          {aviso && <p className="error">{aviso}</p>}

          <p className="sub ayuda">
            Mantené apretado S1 para arrancar: al soltarlo, KM1 se retiene por su contacto 13-14. S0 detiene.
            Disparar F1 abre 95-96 y enciende H2 por 97-98.
          </p>
        </section>
      )}
    </main>
  )
}

function Pulsador(props: { nombre: string; rotulo: string; apretado: boolean; accionar: (a: Accion) => void }) {
  const { nombre, accionar } = props
  const soltar = () => props.apretado && accionar({ tipo: 'soltar', nombre })
  return (
    <button
      className={`pulsador ${props.apretado ? 'apretado' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        accionar({ tipo: 'presionar', nombre })
      }}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      {props.rotulo}
    </button>
  )
}

function Proteccion(props: { nombre: string; rotulo: string; disparado: boolean; accionar: (a: Accion) => void }) {
  const { nombre } = props
  return (
    <div className="caja">
      <span>{props.rotulo}</span>
      <strong className={props.disparado ? 'mal' : 'bien'}>{props.disparado ? 'disparado' : 'normal'}</strong>
      <button onClick={() => props.accionar({ tipo: props.disparado ? 'rearmar' : 'disparar', nombre })}>
        {props.disparado ? 'Rearmar' : 'Disparar'}
      </button>
    </div>
  )
}

function Indicador(props: { rotulo: string; encendido: boolean; color?: 'verde' | 'rojo'; texto?: string }) {
  return (
    <div className="caja">
      <span className={`luz ${props.encendido ? `on ${props.color ?? 'verde'}` : ''}`} aria-hidden />
      <span>{props.rotulo}</span>
      <strong>{props.texto ?? (props.encendido ? 'encendido' : 'apagado')}</strong>
    </div>
  )
}
