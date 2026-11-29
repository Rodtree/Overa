import { useState, type InputHTMLAttributes } from 'react'
import type { Esquema } from '../motor-pkg/motor.js'
import { cambiarParametros, contactores, enderezar, esNumerable, renombrar, renumerar } from './estado'
import type { Seleccion } from './Lienzo'
import { simbolo } from './simbolos'

interface Props {
  esquema: Esquema
  seleccion: Seleccion
  cambiar: (e: Esquema) => void
  rotar: () => void
  borrar: () => void
}

/** Campo de texto que se aplica al salir o con Enter (así un nombre a medio escribir no rompe nada). */
function Campo({ valor, aplicar, ...resto }: { valor: string; aplicar: (v: string) => void } & InputHTMLAttributes<HTMLInputElement>) {
  const [texto, setTexto] = useState(valor)
  const [previo, setPrevio] = useState(valor)
  if (valor !== previo) {
    setPrevio(valor)
    setTexto(valor)
  }
  return (
    <input
      {...resto}
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => texto !== valor && aplicar(texto)}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

export function Propiedades({ esquema, seleccion, cambiar, rotar, borrar }: Props) {
  if (!seleccion) {
    return (
      <aside className="propiedades">
        <p className="sub">
          Tocá un componente de la lista para agregarlo; después arrastralo a su lugar. Para cablear, tocá un borne y después otro; en el medio podés tocar el fondo para hacer quiebres, o terminar sobre otro cable para unirlo. Dos cables que se cruzan no se conectan. Arrastrá el fondo
          para moverte y usá la rueda para el zoom.
        </p>
        <p className="sub atajos">
          <kbd>R</kbd> rota · <kbd>Supr</kbd> borra · <kbd>Esc</kbd> cancela · <kbd>Ctrl</kbd>+<kbd>Z</kbd> deshace
        </p>
      </aside>
    )
  }

  if (seleccion.tipo === 'cable') {
    const w = esquema.cables.find((x) => x.id === seleccion.id)
    if (!w) return <aside className="propiedades" />
    const nombre = (id: string) => esquema.componentes.find((c) => c.id === id)?.nombre ?? '?'
    return (
      <aside className="propiedades">
        <h3>Cable</h3>
        <p>
          {nombre(w.desde.componente)}:{w.desde.borne} → {nombre(w.hasta.componente)}:{w.hasta.borne}
        </p>
        {w.puntos?.length ? (
          <small className="sub">Arrastrá los cuadraditos para mover los quiebres.</small>
        ) : (
          <small className="sub">Doble clic sobre el cable para sacar una derivación.</small>
        )}
        <div className="fila chica">
          {!!w.puntos?.length && <button onClick={() => cambiar(enderezar(esquema, w.id))}>Enderezar</button>}
          <button onClick={borrar}>Borrar cable</button>
        </div>
      </aside>
    )
  }

  const c = esquema.componentes.find((x) => x.id === seleccion.id)
  const def = simbolo(c?.simbolo)
  if (!c || !def) return <aside className="propiedades" />
  if (def.forma === 'union') {
    return (
      <aside className="propiedades">
        <h3>Punto de unión</h3>
        <small className="sub">Une los cables que llegan a él. Tocalo para sacar otro cable o arrastralo para moverlo.</small>
        <div className="fila chica">
          <button onClick={borrar}>Borrar (Supr)</button>
        </div>
      </aside>
    )
  }
  const opcionesVincula = contactores(esquema)
  const vincula = c.parametros?.vincula ?? []

  return (
    <aside className="propiedades">
      <h3>{def.rotulo}</h3>
      <label>
        Designación
        <Campo valor={c.nombre} aplicar={(v) => cambiar(renombrar(esquema, c.id, v))} autoCapitalize="characters" />
      </label>
      {def.enlaza && <small className="sub">Los símbolos con la misma designación son el mismo aparato.</small>}

      {esNumerable(def) && (
        <label>
          Número de contacto
          <Campo
            valor={(c.bornes?.[0] ?? '')[0] ?? ''}
            aplicar={(v) => cambiar(renumerar(esquema, c.id, Number(v)))}
            inputMode="numeric"
            maxLength={1}
          />
        </label>
      )}

      {c.bornes && c.bornes.length > 0 && (
        <p className="sub">Bornes: {c.bornes.join(' · ')}</p>
      )}

      {def.forma === 'bobina_temporizada' && (
        <label>
          Tiempo (segundos)
          <Campo
            valor={String((c.parametros?.retardoMs ?? 5000) / 1000)}
            aplicar={(v) => {
              const s = Number(v.replace(',', '.'))
              if (Number.isFinite(s) && s >= 0) cambiar(cambiarParametros(esquema, c.id, { ...c.parametros, retardoMs: Math.round(s * 1000) }))
            }}
            inputMode="decimal"
          />
        </label>
      )}

      {def.tipo === 'enclavamiento_mecanico' &&
        [0, 1].map((i) => (
          <label key={i}>
            Contactor {i + 1}
            <select
              value={vincula[i] ?? ''}
              onChange={(e) => {
                const nueva = [vincula[0] ?? '', vincula[1] ?? '']
                nueva[i] = e.target.value
                cambiar(cambiarParametros(esquema, c.id, { ...c.parametros, vincula: nueva }))
              }}
            >
              <option value="">—</option>
              {opcionesVincula.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ))}

      <div className="fila chica">
        <button onClick={rotar}>Rotar (R)</button>
        <button onClick={borrar}>Borrar (Supr)</button>
      </div>
    </aside>
  )
}
