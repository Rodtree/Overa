import { useState, type PointerEvent as PE } from 'react'
import { RotateCcw } from 'lucide-react'
import { COLORES_DIBUJO, esColorValido, hexAHsv, hexARgb, hsvAHex, normalizarHex, rgbAHex, type Hsv } from './colores'

interface Props {
  /** Cuántos componentes hay elegidos en el dibujo (0 si no hay ninguno). */
  elegidos: number
  /** Cuántos componentes tiene el dibujo en total. */
  total: number
  /** Color que ya tienen los componentes a los que se aplicaría (si todos tienen el mismo). */
  actual: string | undefined
  /** Aplica el color (o lo saca con `undefined`) a los elegidos o a todos. */
  aplicar: (color: string | undefined, alcance: 'seleccion' | 'todos') => void
}

const PREDETERMINADO: Hsv = { h: 248, s: 0.65, v: 0.72 }

/** Mueve un valor 0–1 según dónde está el puntero dentro de un elemento. */
function posicion(e: PE<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
}

export function PanelColor({ elegidos, total, actual, aplicar }: Props) {
  const [alcanceElegido, setAlcance] = useState<'seleccion' | 'todos'>('seleccion')
  const alcance = elegidos > 0 ? alcanceElegido : 'todos'
  const [hsv, setHsv] = useState<Hsv>(actual && esColorValido(actual) ? hexAHsv(actual) : PREDETERMINADO)
  const [hexTexto, setHexTexto] = useState<string | null>(null)
  const [arrastrando, setArrastrando] = useState(false)

  // Si el color de lo elegido cambia desde afuera (otra selección, deshacer), el selector lo sigue.
  const [visto, setVisto] = useState(actual)
  if (actual !== visto) {
    setVisto(actual)
    if (!arrastrando && actual && esColorValido(actual)) {
      const nuevo = hexAHsv(actual)
      // Un gris o negro puro pierde el matiz al convertirse: se conserva el que había.
      setHsv({ ...nuevo, h: nuevo.s === 0 || nuevo.v === 0 ? hsv.h : nuevo.h })
    }
  }

  const hex = hsvAHex(hsv)
  const [r, g, b] = hexARgb(hex)
  const mover = setHsv
  const soltar = () => {
    if (!arrastrando) return
    setArrastrando(false)
    aplicar(hsvAHex(hsv), alcance)
  }
  const tomar = (f: (e: PE<HTMLElement>) => void) => (e: PE<HTMLElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setArrastrando(true)
    f(e)
  }
  const poner = (c: string) => {
    mover(hexAHsv(c))
    aplicar(c, alcance)
  }
  const confirmarHex = () => {
    const n = hexTexto === null ? null : normalizarHex(hexTexto)
    setHexTexto(null)
    if (n) poner(n)
  }
  const canal = (i: 0 | 1 | 2, texto: string) => {
    const n = Number(texto)
    if (texto.trim() === '' || !Number.isFinite(n)) return
    const c: [number, number, number] = [r, g, b]
    c[i] = Math.min(255, Math.max(0, Math.round(n)))
    poner(rgbAHex(...c))
  }

  return (
    <aside className="propiedades panel-color">
      <div className="alcance" role="group" aria-label="A qué se aplica el color">
        <button
          type="button"
          className={alcance === 'seleccion' ? 'activo' : ''}
          disabled={elegidos === 0}
          aria-pressed={alcance === 'seleccion'}
          onClick={() => setAlcance('seleccion')}
        >
          Elegidos{elegidos ? ` (${elegidos})` : ''}
        </button>
        <button type="button" className={alcance === 'todos' ? 'activo' : ''} aria-pressed={alcance === 'todos'} onClick={() => setAlcance('todos')}>
          Todos ({total})
        </button>
      </div>
      {elegidos === 0 && <small className="sub">Elegí componentes en el dibujo para pintar solo esos, o pintá todos de una vez.</small>}

      <div className="selector">
        <div
          className="sv"
          style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
          onPointerDown={tomar((e) => {
            const p = posicion(e)
            mover({ ...hsv, s: p.x, v: 1 - p.y })
          })}
          onPointerMove={(e) => {
            if (!arrastrando) return
            const p = posicion(e)
            mover({ ...hsv, s: p.x, v: 1 - p.y })
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          role="presentation"
        >
          <span className="mira" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
        </div>
        <div
          className="matiz"
          onPointerDown={tomar((e) => mover({ ...hsv, h: posicion(e).y * 360 }))}
          onPointerMove={(e) => arrastrando && mover({ ...hsv, h: posicion(e).y * 360 })}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          role="presentation"
        >
          <span className="mira" style={{ top: `${(hsv.h / 360) * 100}%`, background: `hsl(${hsv.h} 100% 50%)` }} />
        </div>
      </div>

      <div className="valores">
        <input
          className="hex"
          aria-label="Código hexadecimal"
          value={hexTexto ?? hex}
          onChange={(e) => setHexTexto(e.target.value)}
          onBlur={confirmarHex}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          spellCheck={false}
        />
        <div className="rgb">
          {(['R', 'G', 'B'] as const).map((n, i) => (
            <label key={n}>
              <input
                inputMode="numeric"
                aria-label={n}
                value={[r, g, b][i]}
                onChange={(e) => canal(i as 0 | 1 | 2, e.target.value)}
              />
              <span>{n}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="muestras" role="group" aria-label="Colores rápidos">
        {COLORES_DIBUJO.map(([nombre, codigo]) => (
          <button
            key={codigo}
            type="button"
            className={`muestra ${actual?.toLowerCase() === codigo ? 'activa' : ''}`}
            style={{ background: codigo }}
            title={nombre}
            aria-label={nombre}
            onClick={() => poner(codigo)}
          />
        ))}
      </div>

      <button type="button" className="restablecer" onClick={() => aplicar(undefined, alcance)}>
        <RotateCcw className="h-4 w-4" /> Volver al color predeterminado
      </button>
      <small className="sub">Solo cambia el dibujo en pantalla: al exportar sale todo en negro.</small>
    </aside>
  )
}
