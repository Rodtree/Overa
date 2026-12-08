// Dibujo de cada símbolo en coordenadas locales (sin girar), en píxeles.
// Los bornes de un símbolo de dos bornes están en (0, 0) y (0, 80).
// Trazos según IEC 60617, simplificados.
import type { ReactNode } from 'react'
import type { EstadoSimulacion } from '../motor'
import { COLORES, G, PLENO_SIN_COLOR, RPM_POR_DEFECTO, type DefSimbolo } from './simbolos'
import { formatoTiempo } from './tiempo'

export type EstadoDispositivo = EstadoSimulacion['dispositivos'][number]

const L = 4 * G // largo de un símbolo de dos bornes


/** Contacto NA: abierto en reposo; `cerrado` lo dibuja accionado. */
function ContactoNA({ x = 0, cerrado = false }: { x?: number; cerrado?: boolean }) {
  return <path d={cerrado ? `M${x} 0V30M${x} ${L}V50L${x - 2} 30` : `M${x} 0V30M${x} ${L}V50L${x - 13} 28`} />
}

/** Contacto NC: cerrado en reposo; `abierto` lo dibuja accionado (la lámina se separa del tope). */
function ContactoNC({ x = 0, abierto = false }: { x?: number; abierto?: boolean }) {
  return <path d={abierto ? `M${x} 0V30H${x + 10}M${x} ${L}V50L${x - 12} 31` : `M${x} 0V30H${x + 10}M${x} ${L}V50L${x + 12} 27`} />
}

/** Accionamiento a la izquierda del contacto, a media altura. `empujado` lo corre hacia el contacto. */
function Mando({ children, empujado = false }: { children: ReactNode; empujado?: boolean }) {
  return (
    <g transform={empujado ? 'translate(6 0)' : undefined}>
      <path d="M-7 39H-26" strokeDasharray="3 3" />
      {children}
    </g>
  )
}

const pulsador = <path d="M-26 31V47M-26 31h-4M-26 47h-4" />

/** Contador de tiempo de un temporizador: lo que lleva, el total y lo que falta (solo si está corriendo). */
function Tiempos({ estado, x, y, centrado }: { estado?: EstadoDispositivo; x: number; y: number; centrado?: boolean }) {
  if (estado?.totalMs === undefined || estado.transcurridoMs === undefined) return null
  const corriendo = estado.progreso !== undefined
  const falta = Math.max(0, estado.totalMs - estado.transcurridoMs)
  const ancla = centrado ? 'middle' : 'start'
  return (
    <g className="tiempos" fontSize={8} stroke="none" fill="currentColor" textAnchor={ancla}>
      <text x={x} y={y}>{`${formatoTiempo(estado.transcurridoMs)} / ${formatoTiempo(estado.totalMs)}`}</text>
      {corriendo && <text x={x} y={y + 10}>{`faltan ${formatoTiempo(falta)}`}</text>}
    </g>
  )
}

function Dos({ forma, tipo, color, estado, numero }: { forma: DefSimbolo['forma']; tipo: DefSimbolo['tipo']; color?: string; estado?: EstadoDispositivo; numero?: number }) {
  // `a`: el aparato está accionado (contactor cerrado, pulsador apretado, térmico disparado…).
  const a = estado?.activo ?? false
  const energizado = estado?.energizado ?? false
  if (forma.startsWith('sensor_')) return <Sensor forma={forma} accionado={a} />
  switch (forma) {
    case 'contacto_na':
      return <ContactoNA cerrado={a} />
    case 'contacto_nc':
      return <ContactoNC abierto={a} />
    case 'pulsador_na':
      return (
        <>
          <ContactoNA cerrado={a} />
          <Mando empujado={a}>{pulsador}</Mando>
        </>
      )
    case 'pulsador_nc':
      return (
        <>
          <ContactoNC abierto={a} />
          <Mando empujado={a}>{pulsador}</Mando>
        </>
      )
    case 'emergencia':
      return (
        <>
          <ContactoNC abierto={a} />
          <Mando empujado={a}>
            <path d="M-26 29A10 10 0 0 0 -26 49Z" fill="currentColor" />
          </Mando>
        </>
      )
    case 'barrera_emisor':
      return (
        <>
          <path d={`M0 0V32M0 ${L}V52`} />
          <rect x={-12} y={32} width={24} height={16} />
          <text x={0} y={44} textAnchor="middle" fontSize={9} stroke="none" fill="currentColor">
            E
          </text>
          <path d="M16 36l9 -3m-9 7h9m-9 4l9 3" strokeDasharray="2 2" />
        </>
      )
    case 'conmutador_na': {
      // Cierra solo en la posición que le corresponde; sin simulación se dibuja abierto.
      const cierra = estado?.posicion !== undefined && estado.posicion === numero
      return (
        <>
          <ContactoNA cerrado={cierra} />
          <Mando empujado={cierra}>
            <path d={cierra ? 'M-34 39L-26 31V47L-18 39' : 'M-30 31H-26V47H-22'} />
            <text x={-31} y={29} fontSize={8} textAnchor="middle" stroke="none" fill="currentColor">
              {ROMANOS[numero ?? 1]}
            </text>
          </Mando>
        </>
      )
    }
    case 'selector':
      return (
        <>
          <ContactoNA cerrado={a} />
          <Mando>
            <path d={a ? 'M-34 39L-26 31V47L-18 39' : 'M-30 31H-26V47H-22'} />
          </Mando>
        </>
      )
    case 'termico_nc':
    case 'termico_na':
      return (
        <>
          {forma === 'termico_nc' ? <ContactoNC abierto={a} /> : <ContactoNA cerrado={a} />}
          <Mando>
            <path d="M-26 34h-6v10h-6" />
          </Mando>
        </>
      )
    case 'temporizado_nc':
    case 'temporizado_na':
      return (
        <>
          {forma === 'temporizado_nc' ? <ContactoNC abierto={a} /> : <ContactoNA cerrado={a} />}
          <Mando>
            <path d="M-26 31A8 8 0 0 0 -26 47" />
          </Mando>
        </>
      )
    case 'bobina':
    case 'bobina_temporizada':
      return (
        <>
          <path d={`M0 0V26M0 ${L}V54`} />
          <rect x={-16} y={26} width={32} height={28} className={energizado ? 'energizada' : undefined} />
          {forma === 'bobina_temporizada' && <path d="M-16 26h10v28h-10z" fill="currentColor" />}
          {ROTULO_BOBINA[tipo] && (
            <text x={21} y={44} fontSize={10} stroke="none" fill="currentColor">
              {ROTULO_BOBINA[tipo]}
            </text>
          )}
          <Tiempos estado={estado} x={21} y={56} />
        </>
      )
    case 'rele_fase':
      return (
        <>
          <path d="M0 0V26M40 0V26M80 0V26" />
          <rect x={-14} y={26} width={108} height={28} className={energizado ? 'energizada' : undefined} />
          <text x={40} y={44} fontSize={11} textAnchor="middle" stroke="none" fill="currentColor">
            {tipo === 'rele_secuencia_fase' ? '3Φ ↻' : '3Φ'}
          </text>
        </>
      )
    case 'contador':
      return (
        <>
          <path d={`M0 0V26M0 ${L}V54M40 0V26M40 ${L}V54`} />
          <rect x={-14} y={26} width={68} height={28} className={energizado ? 'energizada' : undefined} />
          <text x={20} y={44} fontSize={11} textAnchor="middle" stroke="none" fill="currentColor">
            {estado?.cuenta !== undefined ? `CTR ${estado.cuenta}` : 'CTR'}
          </text>
          <text x={46} y={22} fontSize={9} stroke="none" fill="currentColor">
            R
          </text>
        </>
      )
    case 'piloto':
      return (
        <>
          <path d={`M0 0V28M0 ${L}V52`} />
          <circle
            cx={0}
            cy={40}
            r={12}
            fill={energizado ? (color ? COLORES[color]?.pleno : undefined) ?? PLENO_SIN_COLOR : color ? COLORES[color]?.tinte : 'none'}
            className={energizado ? 'encendido' : undefined}
          />
          <path d="M-8.5 31.5l17 17M8.5 31.5l-17 17" />
          {color && COLORES[color] && (
            <text x={16} y={44} fontSize={10} stroke="none" fill="currentColor">
              {COLORES[color].codigo}
            </text>
          )}
        </>
      )
    case 'fusible':
      return <Fusible quemado={a} />
    default:
      return null
  }
}

/** Sensor de contacto seco: el contacto NA o NC con su accionamiento propio a la izquierda. */
const letraSensor = (t: string) => (
  <text x={-33} y={42} fontSize={9} textAnchor="middle" stroke="none" fill="currentColor">
    {t}
  </text>
)

/** Accionamiento de un sensor, dibujado a la izquierda de donde iría el contacto. */
function mandoSensor(clase: string): ReactNode {
  switch (clase) {
    case 'fc': // palanca con rodillo
      return <circle cx={-30} cy={39} r={4} />
    case 'presion':
      return (
        <>
          <circle cx={-33} cy={39} r={7} />
          {letraSensor('p')}
        </>
      )
    case 'vacio':
      return (
        <>
          <circle cx={-33} cy={39} r={7} />
          {letraSensor('-p')}
        </>
      )
    case 'termostato':
      return (
        <>
          <rect x={-40} y={32} width={14} height={14} />
          {letraSensor('θ')}
        </>
      )
    case 'barrera': // receptor: caja con la flecha de luz que le llega
      return (
        <>
          <rect x={-40} y={32} width={14} height={14} />
          <path d="M-47 29l6 5m-1-4l1 4l-4 -1" />
          {letraSensor('R')}
        </>
      )
    default: // detectores: rombo con la inicial de lo que detectan
      return (
        <>
          <path d="M-40 39L-33 32L-26 39L-33 46Z" />
          {letraSensor(clase === 'inductivo' ? 'L' : clase === 'capacitivo' ? 'C' : 'M')}
        </>
      )
  }
}

/** Letra al costado de la bobina de los temporizadores y relés especiales. */
const ROTULO_BOBINA: Record<string, string> = {
  temporizador_conexion_desconexion: 'T/T',
  temporizador_pulso_conexion: 'Pc',
  temporizador_pulso_desconexion: 'Pd',
  temporizador_intermitente: '↻',
  temporizador_estrella_triangulo: 'Y-Δ',
  rele_impulso: 'I',
}

const LETRA_SENSOR: Record<string, string> = { fc: 'FC', presion: 'P', vacio: 'V', termostato: 'T', barrera: 'R', inductivo: 'L', capacitivo: 'C', magnetico: 'M' }

/** Sensor: una caja con la letra de lo que detecta y su contacto adentro (bornes arriba y abajo). */
function Sensor({ forma, accionado }: { forma: string; accionado: boolean }) {
  const [, clase, tipo] = forma.split('_')
  return (
    <>
      <rect x={-38} y={12} width={54} height={56} rx={2} />
      <text x={-20} y={44} fontSize={clase === 'fc' ? 10 : 12} textAnchor="middle" stroke="none" fill="currentColor">
        {LETRA_SENSOR[clase] ?? '?'}
      </text>
      {tipo === 'nc' ? <ContactoNC abierto={accionado} /> : <ContactoNA cerrado={accionado} />}
    </>
  )
}

/** Cuerpo de un sensor: una caja con el símbolo de lo que detecta adentro (se corre al accionarlo). */
function CuerpoSensor({ clase, accionado }: { clase: string; accionado: boolean }) {
  return (
    <>
      <rect x={-48} y={20} width={44} height={40} rx={3} />
      <g transform={`translate(${accionado ? -22 : -26} 40) scale(1.6) translate(32 -39)`} strokeWidth={1.2}>
        {mandoSensor(clase)}
      </g>
    </>
  )
}

/** Varios contactos del mismo aparato lado a lado, unidos por la línea de accionamiento. */
function Contactos({ nc, n, accionado }: { nc: boolean; n: number; accionado: boolean }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (nc ? <ContactoNC key={i} x={i * 2 * G} abierto={accionado} /> : <ContactoNA key={i} x={i * 2 * G} cerrado={accionado} />))}
      {n > 1 && <path d={`M-6 39H${(n - 1) * 2 * G - 6}`} strokeDasharray="3 3" />}
    </>
  )
}

function Fusible({ x = 0, quemado = false }: { x?: number; quemado?: boolean }) {
  return quemado ? (
    <>
      <path d={`M${x} 0V30M${x} ${L}V50`} />
      <rect x={x - 7} y={22} width={14} height={36} className="quemado" />
      <path d={`M${x - 7} 58L${x + 7} 22`} className="quemado" />
    </>
  ) : (
    <>
      <path d={`M${x} 0V${L}`} />
      <rect x={x - 7} y={22} width={14} height={36} />
    </>
  )
}

/**
 * Disparadores de un interruptor (IEC 60617): magnético (I>) arriba y térmico (bimetal) abajo,
 * unidos a los polos. El guardamotor suma el accionamiento manual.
 */
function Disparadores({ manual }: { manual: boolean }) {
  return (
    <>
      <path d="M-22 39h15" strokeDasharray="3 3" />
      <rect x={-36} y={25} width={14} height={14} />
      <text x={-29} y={35.5} textAnchor="middle" fontSize={8} stroke="none" fill="currentColor">
        I&gt;
      </text>
      <rect x={-36} y={39} width={14} height={14} />
      <path d="M-33 49h4v-6h4" />
      {manual && <path d="M-29 25V13M-35 13h12" />}
    </>
  )
}

function Tripolar({ forma, tipo, estado, n }: { forma: DefSimbolo['forma']; tipo: DefSimbolo['tipo']; estado?: EstadoDispositivo; n: number }) {
  const xs = Array.from({ length: n }, (_, i) => i * 2 * G)
  const a = estado?.activo ?? false
  if (forma === 'polos_fusible') return <>{xs.map((x) => <Fusible key={x} x={x} quemado={a} />)}</>
  if (forma === 'polos_termico')
    return (
      <>
        {xs.map((x) => (
          <path key={x} d={`M${x} 0V28h-6v12h6V${L}`} />
        ))}
        <rect x={-14} y={22} width={4 * G + 28} height={24} strokeDasharray="4 3" />
      </>
    )
  return (
    <>
      {xs.map((x) => (
        <g key={x}>
          <ContactoNA x={x} cerrado={a} />
          {forma === 'polos_interruptor' && <path d={`M${x - 5} 25l10 10M${x + 5} 25l-10 10`} />}
        </g>
      ))}
      {n > 1 && <path d={`M-7 39H${xs[n - 1] - 7}`} strokeDasharray="3 3" />}
      {forma === 'polos_interruptor' && <Disparadores manual={tipo === 'guardamotor'} />}
      {forma === 'polos_diferencial' && <Diferencial disparado={estado?.disparado ?? false} />}
      {forma === 'polos_dtm' && (
        <>
          <Disparadores manual={false} />
          <Diferencial disparado={estado?.disparado ?? false} lado={xs[n - 1] + 24} />
        </>
      )}
    </>
  )
}

/** Diferencial: toroide con IΔ y botón de prueba «T» (tocarlo simula una fuga a tierra y lo dispara). */
function Diferencial({ disparado, lado }: { disparado: boolean; lado?: number }) {
  // Solo: a la izquierda. Combinado con la termomagnética (que ya ocupa la izquierda): a la derecha.
  const x = lado ?? -29
  return (
    <>
      {lado === undefined && <path d="M-22 39h15" strokeDasharray="3 3" />}
      <circle cx={x} cy={31} r={7} />
      <text x={x} y={34} fontSize={8} textAnchor="middle" stroke="none" fill="currentColor">
        IΔ
      </text>
      <g data-parte="prueba" className={disparado ? 'prueba disparada' : 'prueba'}>
        <rect x={x - 7} y={44} width={14} height={12} />
        <text x={x} y={53} fontSize={9} textAnchor="middle" stroke="none" fill="currentColor">
          T
        </text>
      </g>
    </>
  )
}

/** Flecha curva que gira alrededor del motor según el sentido de marcha. */
function Giro({ cx, cy, r, marcha }: { cx: number; cy: number; r: number; marcha: 'horario' | 'antihorario' }) {
  const h = marcha === 'horario'
  const ra = r + 7
  // Arco de 100° arriba del motor, con punta de flecha al final.
  const a0 = (-140 * Math.PI) / 180
  const a1 = (-40 * Math.PI) / 180
  const [i, f] = h ? [a0, a1] : [a1, a0]
  const p = (ang: number, rr = ra) => `${cx + rr * Math.cos(ang)} ${cy + rr * Math.sin(ang)}`
  const t = h ? 1 : -1
  const fin = f - t * 0.25
  return (
    <g className="giro">
      <path d={`M${p(i)}A${ra} ${ra} 0 0 ${h ? 1 : 0} ${p(f)}`} fill="none" />
      <path d={`M${p(fin, ra - 5)}L${p(f)}L${p(fin, ra + 5)}`} fill="none" />
      <animateTransform
        attributeName="transform"
        type="rotate"
        from={`0 ${cx} ${cy}`}
        to={`${h ? 360 : -360} ${cx} ${cy}`}
        dur="1.6s"
        repeatCount="indefinite"
      />
    </g>
  )
}

function Motor({ def, estado, rpm }: { def: DefSimbolo; estado?: EstadoDispositivo; rpm?: number }) {
  const marcha = estado?.motor?.marcha
  const conexion = estado?.motor?.conexion
  const arriba = def.posiciones.filter((p) => p.y === 0)
  const abajo = def.posiciones.filter((p) => p.y > 0)
  const fases = def.bornes.filter((b) => b !== 'PE').length - abajo.length
  const cx = ((fases - 1) * 2 * G) / 2
  const cy = 3 * G
  const r = 28
  const hacia = (x: number, y: number) => {
    const ang = Math.atan2(y - cy, x - cx)
    return `M${x} ${y}L${cx + r * Math.cos(ang)} ${cy + r * Math.sin(ang)}`
  }
  const pe = arriba[arriba.length - 1]
  return (
    <>
      <circle cx={cx} cy={cy} r={r} className={marcha === 'horario' || marcha === 'antihorario' ? 'girando' : marcha === 'falta_de_fase' ? 'falla' : undefined} />
      <text x={cx} y={cy + 5} textAnchor="middle" className="texto-simbolo">
        {def.texto}
      </text>
      {(marcha === 'horario' || marcha === 'antihorario') && (
        <>
          <Giro cx={cx} cy={cy} r={r} marcha={marcha} />
          {/* A la derecha y abajo del motor, donde no pasan los cables de los bornes. */}
          <text x={cx + r + 6} y={cy + 24} className="rpm">
            {marcha === 'horario' ? '↻' : '↺'} {rpm ?? RPM_POR_DEFECTO} rpm
            {conexion && ` · ${conexion === 'estrella' ? 'Y' : 'Δ'}`}
          </text>
        </>
      )}
      {marcha === 'falta_de_fase' && (
        <text x={cx + r + 6} y={cy + 24} className="aviso-motor">
          falta de fase
        </text>
      )}
      {arriba.slice(0, -1).map((p) => (
        <path key={p.x} d={hacia(p.x * G, 0)} />
      ))}
      {abajo.map((p) => (
        <path key={p.x} d={hacia(p.x * G, p.y * G)} />
      ))}
      <path d={`M${pe.x * G} 0V${cy}M${pe.x * G - 9} ${cy}h18M${pe.x * G - 6} ${cy + 4}h12M${pe.x * G - 3} ${cy + 8}h6`} />
    </>
  )
}

function Alimentacion({ def }: { def: DefSimbolo }) {
  const ultimo = def.posiciones[def.posiciones.length - 1].x * G
  return (
    <>
      <rect x={-G / 2} y={0} width={ultimo + G} height={22} />
      <text x={ultimo / 2} y={15} textAnchor="middle" className="texto-simbolo">
        {def.texto}
      </text>
      {def.posiciones.map((p) => (
        <path key={p.x} d={`M${p.x * G} 22V${p.y * G}`} />
      ))}
    </>
  )
}

/** `estado`: estado del aparato en la simulación (sin simulación, se dibuja en reposo). */
const ROMANOS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']

/** Conmutador de cruce: en reposo 1-3 y 2-4; accionado se cruzan (1-4 y 2-3). */
function Cruce({ accionado }: { accionado: boolean }) {
  return (
    <>
      <path d={accionado ? 'M0 0V20L40 60V80M40 0V20L0 60V80' : 'M0 0V80M40 0V80'} />
      <path d="M-7 40H-22" strokeDasharray="3 3" />
      <path d={accionado ? 'M-34 32L-26 24V56L-18 48' : 'M-30 24H-26V56H-22'} />
    </>
  )
}

/** Trazos de tiempo (entrada arriba, salida abajo) de cada bloque funcional. */
const TRAZOS_BLOQUE: Record<string, [string, string]> = {
  ton: ['M14-4H22V-16H50V-4H66', 'M14 16H34V4H50V16H66'],
  tof: ['M14-4H22V-16H40V-4H66', 'M14 16H22V4H56V16H66'],
  tonof: ['M14-4H22V-16H40V-4H66', 'M14 16H34V4H56V16H66'],
  tpc: ['M14-4H22V-16H50V-4H66', 'M14 16H22V4H36V16H66'],
  tpd: ['M14-4H22V-16H40V-4H66', 'M14 16H40V4H54V16H66'],
  tint: ['M14-4H18V-16H66', 'M14 16H18V4H28V16H38V4H48V16H58V4H66'],
  imp: ['M14-4H18V-16H28V-4H40V-16H50V-4H66', 'M14 16H18V4H40V16H66'],
}

/** Bloque funcional: caja con el gráfico de tiempos, entrada E a la izquierda y salida S a la derecha. */
function Bloque({ clase, estado }: { clase: string; estado?: EstadoDispositivo }) {
  const contador = clase === 'contador'
  const alto = contador ? 80 : 60
  const [entrada, salida] = TRAZOS_BLOQUE[clase] ?? ['', '']
  return (
    <>
      <rect x={0} y={-30} width={80} height={alto} className={estado?.activo ? 'energizada' : undefined} />
      {contador ? (
        <text x={40} y={-2} fontSize={12} textAnchor="middle" stroke="none" fill="currentColor">
          {estado?.cuenta !== undefined ? `CTR ${estado.cuenta}` : 'CTR'}
        </text>
      ) : (
        <>
          <path d={entrada} strokeWidth={1.2} />
          <path d={salida} strokeWidth={1.2} style={{ fill: 'none', stroke: estado?.activo ? 'var(--energia)' : undefined }} />
        </>
      )}
      <text x={4} y={contador ? 36 : -20} fontSize={8} stroke="none" fill="currentColor">
        {contador ? 'R' : ''}
      </text>
      {!contador && <Tiempos estado={estado} x={40} y={42} centrado />}
    </>
  )
}

export function Dibujo({
  def,
  color,
  estado,
  rpm,
  numero,
}: {
  def: DefSimbolo
  color?: string
  estado?: EstadoDispositivo
  rpm?: number
  /** Número de orden del contacto (el 2 de 23-24): en qué posición de un conmutador cierra. */
  numero?: number
}) {
  if (def.forma === 'contactos_na' || def.forma === 'contactos_nc')
    return <Contactos nc={def.forma === 'contactos_nc'} n={def.bornes.length / 2} accionado={estado?.activo ?? false} />
  if (def.forma.startsWith('cuerpo_'))
    return <CuerpoSensor clase={def.forma.slice(7)} accionado={estado?.activo ?? false} />
  if (def.forma.startsWith('bloque_')) return <Bloque clase={def.forma.slice(7)} estado={estado} />
  if (def.forma === 'conmutador_cruce') return <Cruce accionado={estado?.activo ?? false} />
  if (def.forma === 'enclavamiento')
    return (
      <>
        <path d="M-14 -10H14L0 12Z" />
        <path d="M-40 0H-14M14 0H40" strokeDasharray="3 3" />
      </>
    )
  if (def.forma === 'motor') return <Motor def={def} estado={estado} rpm={rpm} />
  if (def.forma === 'alimentacion') return <Alimentacion def={def} />
  if (def.forma.startsWith('polos_')) return <Tripolar forma={def.forma} tipo={def.tipo} estado={estado} n={def.bornes.length / 2} />
  return <Dos forma={def.forma} tipo={def.tipo} color={color} estado={estado} numero={numero} />
}
