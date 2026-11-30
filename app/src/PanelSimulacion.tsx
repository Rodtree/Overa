import type { ReactNode } from 'react'
import type { Accion, EstadoSimulacion } from './motor'
import type { Sim } from './useSimulacion'

type EstadoDispositivo = EstadoSimulacion['dispositivos'][number]

const VELOCIDADES = [
  { valor: 1, rotulo: 'Normal' },
  { valor: 0.1, rotulo: 'Lenta ×0,1' },
  { valor: 0.01, rotulo: 'Muy lenta ×0,01' },
  { valor: 0, rotulo: 'Pausa' },
]

/** Panel de mando: muestra pulsadores, protecciones, aparatos y motores de una simulación. */
export function PanelSimulacion({ sim, ayuda }: { sim: Sim; ayuda?: string }) {
  const { carga, estado, velocidad, setVelocidad, accionar, pasoAPaso, reiniciar, aviso } = sim
  const grupo = (tipos: string[]) => estado?.dispositivos.filter((d) => tipos.includes(d.tipo)) ?? []

  if (carga.fase === 'cargando') return <p>Cargando motor…</p>
  if (carga.fase === 'error')
    return (
      <p className="error" data-testid="error">
        No se pudo cargar el motor: {carga.mensaje}
      </p>
    )
  if (carga.fase === 'esquema')
    return (
      <section className="errores-esquema">
        <h2>El esquema tiene errores</h2>
        {carga.errores.map((m) => (
          <p key={m} className="error">
            {m}
          </p>
        ))}
      </section>
    )
  if (!estado) return null

  return (
    <section data-testid="resultado">
      <div className="fila barra">
        <span className="reloj">t = {(estado.tiempoMs / 1000).toFixed(3)} s</span>
        {VELOCIDADES.map((v) => (
          <button key={v.valor} className={velocidad === v.valor ? 'elegido' : ''} onClick={() => setVelocidad(v.valor)}>
            {v.rotulo}
          </button>
        ))}
        {velocidad === 0 && <button onClick={pasoAPaso}>Siguiente cambio ▸</button>}
        <button onClick={reiniciar}>Reiniciar</button>
      </div>

      {ayuda && <p className="sub ayuda">{ayuda}</p>}
      <Grupo titulo="Mando" lista={grupo(MANDOS)}>
        {(d) => <Mando key={d.nombre} d={d} accionar={accionar} />}
      </Grupo>
      <Grupo titulo="Protecciones" lista={grupo(PROTECCIONES)}>
        {(d) => <Proteccion key={d.nombre} d={d} accionar={accionar} />}
      </Grupo>
      <Grupo titulo="Aparatos" lista={grupo(APARATOS)}>
        {(d) => <Indicador key={d.nombre} d={d} />}
      </Grupo>
      <Grupo titulo="Motores" lista={grupo(MOTORES)}>
        {(d) => <Motor key={d.nombre} d={d} />}
      </Grupo>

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
  )
}

const MANDOS = ['pulsador_na', 'pulsador_nc', 'pulsador_emergencia', 'selector']
const PROTECCIONES = ['rele_termico', 'fusible', 'guardamotor', 'interruptor_termomagnetico']
const APARATOS = ['contactor', 'rele_auxiliar', 'temporizador_conexion', 'temporizador_desconexion', 'luz_piloto']
const MOTORES = ['motor_trifasico3_bornes', 'motor_trifasico6_bornes', 'motor_monofasico']

/** Un grupo de tarjetas; si no tiene nada, no se muestra. */
function Grupo({
  titulo,
  lista,
  children,
}: {
  titulo: string
  lista: EstadoDispositivo[]
  children: (d: EstadoDispositivo) => ReactNode
}) {
  if (lista.length === 0) return null
  return (
    <>
      <h2>{titulo}</h2>
      <div className="fila">{lista.map(children)}</div>
    </>
  )
}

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
