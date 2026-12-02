import { useState } from 'react'
import { Search } from 'lucide-react'
import { Dibujo } from './Dibujo'
import { CATEGORIAS, G, SIMBOLOS, caja, type DefSimbolo } from './simbolos'

export function Icono({ def }: { def: DefSimbolo }) {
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

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** `categoria`: solo esa; sin ella, la lista completa. Con texto en el buscador, todos los que coincidan. */
export function Paleta({ agregar, categoria = null }: { agregar: (simboloId: string) => void; categoria?: string | null }) {
  const [q, setQ] = useState('')
  const buscado = sinTildes(q.trim())

  const boton = (s: DefSimbolo) => (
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
  )

  const coincidencias = buscado ? SIMBOLOS.filter((s) => !s.oculto && sinTildes(`${s.rotulo} ${s.categoria}`).includes(buscado)) : []

  return (
    <nav className="paleta" aria-label="Componentes">
      <div className="buscador">
        <Search aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar componente…" aria-label="Buscar componente" />
      </div>
      {buscado ? (
        coincidencias.length ? (
          <div className="items">{coincidencias.map(boton)}</div>
        ) : (
          <p className="sin-resultados">No hay componentes con “{q.trim()}”.</p>
        )
      ) : (
        CATEGORIAS.filter((c) => !categoria || c === categoria).map((cat) => (
          <details key={cat} open className={categoria ? 'fija' : undefined}>
            <summary>{cat}</summary>
            <div className="items">{SIMBOLOS.filter((s) => s.categoria === cat && !s.oculto).map(boton)}</div>
          </details>
        ))
      )}
    </nav>
  )
}
