import { useCallback, useEffect, useRef, useState } from 'react'
import arranqueDirecto from './ejemplos/arranque-directo.json'
import estrellaTriangulo from './ejemplos/estrella-triangulo.json'
import inversionDeGiro from './ejemplos/inversion-de-giro.json'
import { cargarMotor, type Accion, type Esquema, type EstadoSimulacion } from './motor'
import type { Simulacion } from './motor-pkg/motor.js'

type EstadoDispositivo = EstadoSimulacion['dispositivos'][number]

const EJEMPLOS: { id: string; esquema: Esquema; ayuda: string }[] = [
  {
    id: 'arranque-directo',
    esquema: arranqueDirecto as Esquema,
    ayuda:
      'Mantené apretado S1: KM1 cierra y se retiene por 13-14. S0 detiene. Disparar F1 abre 95-96 y enciende H2 por 97-98.',
  },
  {
    id: 'inversion-de-giro',
    esquema: inversionDeGiro as Esquema,
    ayuda:
      'S1 hace girar M1 a la derecha (KM1) y S2 a la izquierda (KM2); para cambiar de sentido hay que parar con S0. Los enclavamientos impiden cerrar los dos a la vez. Probá quemar un solo fusible (F3, F4 o F5): el motor queda en falta de fase y a los 4 s dispara el relé térmico F1.',
  },
  {
    id: 'estrella-triangulo',
    esquema: estrellaTriangulo as Esquema,
    ayuda:
      'Pulsá S1: M1 arranca en estrella (KM1 + KM2). A los 4 s, KT1 pasa a triángulo (KM1 + KM3). El enclavamiento eléctrico y el mecánico impiden que KM2 y KM3 cierren juntos (si cerraran, sería un cortocircuito y dispararía Q1). Probá la cámara lenta para ver la transición.',
  },
]

const VELOCIDADES = [
  { valor: 1, rotulo: 'Normal' },
  { valor: 0.1, rotulo: 'Lenta ×0,1' },
  { valor: 0.01, rotulo: 'Muy lenta ×0,01' },
  { valor: 0, rotulo: 'Pausa' },
]

type Carga = { fase: 'cargando' } | { fase: 'listo'; version: string } | { fase: 'error'; mensaje: string }

export default function App() {
  const [carga, setCarga] = useState<Carga>({ fase: 'cargando' })
  const [ejemplo, setEjemplo] = useState(EJEMPLOS[0])
  const [estado, setEstado] = useState<EstadoSimulacion | null>(null)
  const [velocidad, setVelocidad] = useState(1)
  const [aviso, setAviso] = useState<string | null>(null)
  const sim = useRef<Simulacion | null>(null)
  const velocidadRef = useRef(velocidad)
  useEffect(() => {
    velocidadRef.current = velocidad
  }, [velocidad])

  // Crear la simulación del ejemplo elegido.
  useEffect(() => {
    let cancelado = false
    cargarMotor()
      .then((motor) => {
        if (cancelado) return
        sim.current?.free()
        sim.current = motor.simular(ejemplo.esquema)
        setEstado(sim.current.estado())
        setAviso(null)
        setCarga({ fase: 'listo', version: motor.version })
      })
      .catch((e: unknown) => setCarga({ fase: 'error', mensaje: String(e) }))
    return () => {
      cancelado = true
    }
  }, [ejemplo])

  useEffect(() => () => sim.current?.free(), [])

  // El tiempo de simulación avanza con el reloj real, escalado por la velocidad.
  useEffect(() => {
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
  }, [])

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

  const reiniciar = () => setEjemplo({ ...ejemplo })

  const grupo = (tipos: string[]) => estado?.dispositivos.filter((d) => tipos.includes(d.tipo)) ?? []

  return (
    <main>
      <h1>Overá</h1>
      <p className="sub">Bloque 3 · potencia, motores y protecciones</p>

      {carga.fase === 'cargando' && <p>Cargando motor…</p>}
      {carga.fase === 'error' && (
        <p className="error" data-testid="error">
          No se pudo cargar el motor: {carga.mensaje}
        </p>
      )}

      {carga.fase === 'listo' && estado && (
        <section data-testid="resultado">
          <div className="fila barra">
            <select value={ejemplo.id} onChange={(e) => setEjemplo(EJEMPLOS.find((x) => x.id === e.target.value)!)}>
              {EJEMPLOS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.esquema.titulo}
                </option>
              ))}
            </select>
            <button onClick={reiniciar}>Reiniciar</button>
          </div>

          <div className="fila barra">
            <span className="reloj">t = {(estado.tiempoMs / 1000).toFixed(3)} s</span>
            {VELOCIDADES.map((v) => (
              <button key={v.valor} className={velocidad === v.valor ? 'elegido' : ''} onClick={() => setVelocidad(v.valor)}>
                {v.rotulo}
              </button>
            ))}
            {velocidad === 0 && <button onClick={pasoAPaso}>Siguiente cambio ▸</button>}
          </div>

          <p className="sub ayuda">{ejemplo.ayuda}</p>

          <h2>Mando</h2>
          <div className="fila">
            {grupo(['pulsador_na', 'pulsador_nc', 'pulsador_emergencia', 'selector']).map((d) => (
              <Mando key={d.nombre} d={d} accionar={accionar} />
            ))}
          </div>

          <h2>Protecciones</h2>
          <div className="fila">
            {grupo(['rele_termico', 'fusible', 'guardamotor', 'interruptor_termomagnetico']).map((d) => (
              <Proteccion key={d.nombre} d={d} accionar={accionar} />
            ))}
          </div>

          <h2>Aparatos</h2>
          <div className="fila">
            {grupo(['contactor', 'rele_auxiliar', 'temporizador_conexion', 'temporizador_desconexion', 'luz_piloto']).map(
              (d) => (
                <Indicador key={d.nombre} d={d} />
              ),
            )}
          </div>

          {grupo(MOTORES).length > 0 && (
            <>
              <h2>Motores</h2>
              <div className="fila">
                {grupo(MOTORES).map((d) => (
                  <Motor key={d.nombre} d={d} />
                ))}
              </div>
            </>
          )}

          {estado.mensajesFallas.map((m) => (
            <p key={m} className="error">
              {m}
            </p>
          ))}
          {estado.mensajesAdvertencias.map((m) => (
            <p key={m} className="advertencia">
              {m}
            </p>
          ))}
          {aviso && <p className="error">{aviso}</p>}
          <p className="sub pie">Motor v{carga.version}</p>
        </section>
      )}
    </main>
  )
}

const MOTORES = ['motor_trifasico3_bornes', 'motor_trifasico6_bornes', 'motor_monofasico']

const NOMBRE_TIPO: Record<string, string> = {
  motor_trifasico3_bornes: 'motor trifásico',
  motor_trifasico6_bornes: 'motor trifásico 6 bornes',
  motor_monofasico: 'motor monofásico',
  pulsador_na: 'pulsador NA',
  pulsador_nc: 'pulsador NC',
  pulsador_emergencia: 'emergencia',
  selector: 'selector',
  rele_termico: 'relé térmico',
  fusible: 'fusible',
  guardamotor: 'guardamotor',
  interruptor_termomagnetico: 'termomagnética',
  contactor: 'contactor',
  rele_auxiliar: 'relé auxiliar',
  temporizador_conexion: 'temporizador a la conexión',
  temporizador_desconexion: 'temporizador a la desconexión',
  luz_piloto: 'luz piloto',
}

function Mando({ d, accionar }: { d: EstadoDispositivo; accionar: (a: Accion) => void }) {
  const nombre = d.nombre
  const rotulo = `${nombre} · ${NOMBRE_TIPO[d.tipo]}`
  if (d.tipo === 'selector' || d.tipo === 'pulsador_emergencia') {
    return (
      <button className={`pulsador ${d.activo ? 'apretado' : ''}`} onClick={() => accionar({ tipo: 'alternar', nombre })}>
        {rotulo}
        <small>{d.activo ? 'accionado' : 'reposo'}</small>
      </button>
    )
  }
  const soltar = () => d.activo && accionar({ tipo: 'soltar', nombre })
  return (
    <button
      className={`pulsador ${d.activo ? 'apretado' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        accionar({ tipo: 'presionar', nombre })
      }}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      {rotulo}
      <small>mantener apretado</small>
    </button>
  )
}

function Proteccion({ d, accionar }: { d: EstadoDispositivo; accionar: (a: Accion) => void }) {
  const nombre = d.nombre
  const esInterruptor = d.tipo === 'interruptor_termomagnetico' || d.tipo === 'guardamotor'
  const estado = d.disparado ? 'disparado' : esInterruptor ? (d.activo ? 'cerrado' : 'abierto') : 'normal'
  return (
    <div className="caja">
      <span>
        {nombre} · {NOMBRE_TIPO[d.tipo]}
      </span>
      <strong className={d.disparado || (esInterruptor && !d.activo) ? 'mal' : 'bien'}>{estado}</strong>
      <div className="fila chica">
        <button onClick={() => accionar({ tipo: d.disparado ? 'rearmar' : 'disparar', nombre })}>
          {d.disparado ? (d.tipo === 'fusible' ? 'Reponer' : 'Rearmar') : 'Disparar'}
        </button>
        {esInterruptor && !d.disparado && (
          <button onClick={() => accionar({ tipo: 'alternar', nombre })}>{d.activo ? 'Abrir' : 'Cerrar'}</button>
        )}
      </div>
    </div>
  )
}

function Indicador({ d }: { d: EstadoDispositivo }) {
  const esPiloto = d.tipo === 'luz_piloto'
  const esTemporizador = d.tipo.startsWith('temporizador')
  let texto: string
  if (esPiloto) texto = d.energizado ? 'encendido' : 'apagado'
  else if (esTemporizador) texto = d.activo ? 'vencido' : d.progreso !== undefined ? 'contando…' : 'en reposo'
  else texto = d.bloqueado ? 'bloqueado' : d.activo ? 'cerrado' : d.energizado ? 'cerrando…' : 'en reposo'
  const encendido = esPiloto ? d.energizado : d.activo
  return (
    <div className="caja">
      <span className={`luz ${encendido ? 'on verde' : ''} ${d.bloqueado ? 'on rojo' : ''}`} aria-hidden />
      <span>
        {d.nombre} · {NOMBRE_TIPO[d.tipo]}
      </span>
      <strong>{texto}</strong>
      {!esPiloto && <small className="sub">bobina {d.energizado ? 'con tensión' : 'sin tensión'}</small>}
      {esTemporizador && (
        <div className="progreso" aria-hidden>
          <div style={{ width: `${(d.activo ? 1 : (d.progreso ?? 0)) * 100}%` }} />
        </div>
      )}
    </div>
  )
}

const TEXTO_MARCHA = {
  detenido: 'detenido',
  horario: 'gira a la derecha',
  antihorario: 'gira a la izquierda',
  falta_de_fase: 'falta de fase',
} as const

function Motor({ d }: { d: EstadoDispositivo }) {
  const marcha = d.motor?.marcha ?? 'detenido'
  const conexion = d.motor?.conexion
  return (
    <div className="caja">
      <div className={`rotor ${marcha}`} aria-hidden>
        <span />
      </div>
      <span>
        {d.nombre} · {NOMBRE_TIPO[d.tipo]}
      </span>
      <strong className={marcha === 'falta_de_fase' ? 'mal' : marcha === 'detenido' ? '' : 'bien'}>
        {TEXTO_MARCHA[marcha]}
      </strong>
      {conexion && <small className="sub">en {conexion === 'estrella' ? 'estrella' : 'triángulo'}</small>}
    </div>
  )
}
