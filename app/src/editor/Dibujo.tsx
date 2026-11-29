// Dibujo de cada símbolo en coordenadas locales (sin girar), en píxeles.
// Los bornes de un símbolo de dos bornes están en (0, 0) y (0, 80).
// Trazos según IEC 60617, simplificados.
import type { ReactNode } from 'react'
import { COLORES, G, type DefSimbolo } from './simbolos'

const L = 4 * G // largo de un símbolo de dos bornes


function ContactoNA({ x = 0 }: { x?: number }) {
  return <path d={`M${x} 0V30M${x} ${L}V50L${x - 13} 28`} />
}

function ContactoNC({ x = 0 }: { x?: number }) {
  return <path d={`M${x} 0V30H${x + 10}M${x} ${L}V50L${x + 12} 27`} />
}

/** Accionamiento a la izquierda del contacto, a media altura. */
function Mando({ children }: { children: ReactNode }) {
  return (
    <>
      <path d="M-7 39H-26" strokeDasharray="3 3" />
      {children}
    </>
  )
}

const pulsador = <path d="M-26 31V47M-26 31h-4M-26 47h-4" />

function Dos({ forma, color }: { forma: DefSimbolo['forma']; color?: string }) {
  switch (forma) {
    case 'contacto_na':
      return <ContactoNA />
    case 'contacto_nc':
      return <ContactoNC />
    case 'pulsador_na':
      return (
        <>
          <ContactoNA />
          <Mando>{pulsador}</Mando>
        </>
      )
    case 'pulsador_nc':
      return (
        <>
          <ContactoNC />
          <Mando>{pulsador}</Mando>
        </>
      )
    case 'emergencia':
      return (
        <>
          <ContactoNC />
          <Mando>
            <path d="M-26 29A10 10 0 0 0 -26 49Z" fill="currentColor" />
          </Mando>
        </>
      )
    case 'selector':
      return (
        <>
          <ContactoNA />
          <Mando>
            <path d="M-30 31H-26V47H-22" />
          </Mando>
        </>
      )
    case 'termico_nc':
    case 'termico_na':
      return (
        <>
          {forma === 'termico_nc' ? <ContactoNC /> : <ContactoNA />}
          <Mando>
            <path d="M-26 34h-6v10h-6" />
          </Mando>
        </>
      )
    case 'temporizado_nc':
    case 'temporizado_na':
      return (
        <>
          {forma === 'temporizado_nc' ? <ContactoNC /> : <ContactoNA />}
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
          <rect x={-16} y={26} width={32} height={28} />
          {forma === 'bobina_temporizada' && <path d="M-16 26h10v28h-10z" fill="currentColor" />}
        </>
      )
    case 'piloto':
      return (
        <>
          <path d={`M0 0V28M0 ${L}V52`} />
          <circle cx={0} cy={40} r={12} fill={color ? COLORES[color]?.tinte : 'none'} />
          <path d="M-8.5 31.5l17 17M8.5 31.5l-17 17" />
          {color && COLORES[color] && (
            <text x={16} y={44} fontSize={10} stroke="none" fill="currentColor">
              {COLORES[color].codigo}
            </text>
          )}
        </>
      )
    case 'fusible':
      return <Fusible />
    default:
      return null
  }
}

function Fusible({ x = 0 }: { x?: number }) {
  return (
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

function Tripolar({ forma, tipo }: { forma: DefSimbolo['forma']; tipo: DefSimbolo['tipo'] }) {
  const xs = [0, 2 * G, 4 * G]
  if (forma === 'polos_fusible') return <>{xs.map((x) => <Fusible key={x} x={x} />)}</>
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
          <ContactoNA x={x} />
          {forma === 'polos_interruptor' && <path d={`M${x - 5} 25l10 10M${x + 5} 25l-10 10`} />}
        </g>
      ))}
      <path d={`M-7 39H${4 * G - 7}`} strokeDasharray="3 3" />
      {forma === 'polos_interruptor' && <Disparadores manual={tipo === 'guardamotor'} />}
    </>
  )
}

function Motor({ def }: { def: DefSimbolo }) {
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
      <circle cx={cx} cy={cy} r={r} />
      <text x={cx} y={cy + 5} textAnchor="middle" className="texto-simbolo">
        {def.texto}
      </text>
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

export function Dibujo({ def, color }: { def: DefSimbolo; color?: string }) {
  if (def.forma === 'enclavamiento')
    return (
      <>
        <path d="M-14 -10H14L0 12Z" />
        <path d="M-40 0H-14M14 0H40" strokeDasharray="3 3" />
      </>
    )
  if (def.forma === 'motor') return <Motor def={def} />
  if (def.forma === 'alimentacion') return <Alimentacion def={def} />
  if (def.forma.startsWith('polos_')) return <Tripolar forma={def.forma} tipo={def.tipo} />
  return <Dos forma={def.forma} color={color} />
}
