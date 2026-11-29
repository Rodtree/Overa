import { Dibujo } from './Dibujo'
import { CATEGORIAS, G, SIMBOLOS, caja, type DefSimbolo } from './simbolos'

function Icono({ def }: { def: DefSimbolo }) {
  const k = caja(def)
  const m = G * 0.75
  const x = k.x * G - m
  const y = k.y * G - m / 2
  const w = k.w * G + 2 * m
  const h = Math.max(k.h, 1) * G + m
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} className="icono" aria-hidden>
      <g className="trazo">
        <Dibujo def={def} />
      </g>
    </svg>
  )
}

export function Paleta({ agregar }: { agregar: (simboloId: string) => void }) {
  return (
    <nav className="paleta" aria-label="Componentes">
      {CATEGORIAS.map((cat) => (
        <details key={cat} open>
          <summary>{cat}</summary>
          <div className="items">
            {SIMBOLOS.filter((s) => s.categoria === cat && !s.oculto).map((s) => (
              <button
                key={s.id}
                onClick={() => agregar(s.id)}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/overa-simbolo', s.id)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                title={`Tocá para agregar o arrastrá al lienzo: ${s.rotulo}`}
              >
                <Icono def={s} />
                <span>{s.rotulo}</span>
              </button>
            ))}
          </div>
        </details>
      ))}
    </nav>
  )
}
