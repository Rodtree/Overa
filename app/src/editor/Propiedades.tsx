import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import type { Componente, Esquema } from '../motor-pkg/motor.js'
import { cambiarContactoSensor, cambiarParametros, contactores, enderezar, errorNombre, errorNumero, esNumerable, renombrar, renumerar } from './estado'
import type { Seleccion } from './seleccion'
import { Icono } from './Paleta'
import { COLORES, RPM_POR_DEFECTO, simbolo } from './simbolos'
import { formatoTiempo, leerTiempo } from './tiempo'
import { infoVariable, leerNumero, medirVariable, numero, sensorManual, sensorMedido, variableSugerida, VARIABLES } from './variables'

interface Props {
  esquema: Esquema
  seleccion: Seleccion
  /** Aplica un cambio sobre el esquema más reciente (así un cambio tardío no pisa otro). */
  cambiar: (f: (e: Esquema) => Esquema) => void
  rotar: () => void
  borrar: () => void
  /** Abre el panel de ayuda. */
  ayuda?: () => void
}

type PropsCampo = {
  valor: string
  aplicar: (v: string) => void
  /** Si devuelve un mensaje, el valor no se aplica y se muestra el mensaje. */
  validar?: (v: string) => string | null
} & InputHTMLAttributes<HTMLInputElement>

/**
 * Campo de texto que se aplica al salir, con Enter o al elegir otro componente
 * (así un nombre a medio escribir no rompe nada, y tampoco se pierde).
 * Después de aplicar muestra lo que quedó guardado de verdad.
 */
export function Campo({ valor, aplicar, validar, ...resto }: PropsCampo) {
  const [texto, setTexto] = useState(valor)
  const [previo, setPrevio] = useState(valor)
  const [error, setError] = useState<string | null>(null)
  const ultimo = useRef({ texto, valor, aplicar, validar })
  useEffect(() => {
    ultimo.current = { texto, valor, aplicar, validar }
  })
  // Si el campo desaparece (se eligió otro componente) con un cambio sin aplicar, se aplica si es válido.
  useEffect(
    () => () => {
      const u = ultimo.current
      if (u.texto !== u.valor && !u.validar?.(u.texto)) u.aplicar(u.texto)
    },
    [],
  )
  if (valor !== previo) {
    setPrevio(valor)
    setTexto(valor)
  }
  const confirmar = () => {
    if (texto === valor) return
    const mensaje = validar?.(texto) ?? null
    setError(mensaje)
    if (!mensaje) aplicar(texto)
    setTexto(valor)
  }
  return (
    <>
      <input
        {...resto}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          setError(null)
        }}
        onBlur={confirmar}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      {error && <small className="error">{error}</small>}
    </>
  )
}

type ClaveTiempo = 'retardoMs' | 'retardo2Ms' | 'muertoMs'

/** Campos de tiempo de cada temporizador (se escriben en s o ms: «1,5», «250 ms»). */
function etiquetasTiempo(tipo: string): { clave: ClaveTiempo; etiqueta: string; defecto: (primero?: number) => number }[] {
  const t1 = (etiqueta: string) => ({ clave: 'retardoMs' as const, etiqueta, defecto: () => 5000 })
  switch (tipo) {
    case 'temporizador_conexion_desconexion':
      return [t1('Tiempo de conexión'), { clave: 'retardo2Ms', etiqueta: 'Tiempo de desconexión', defecto: (p) => p ?? 5000 }]
    case 'temporizador_intermitente':
      return [t1('Tiempo cerrado'), { clave: 'retardo2Ms', etiqueta: 'Tiempo abierto', defecto: (p) => p ?? 5000 }]
    case 'temporizador_estrella_triangulo':
      return [t1('Tiempo de estrella'), { clave: 'muertoMs', etiqueta: 'Tiempo muerto', defecto: () => 100 }]
    case 'temporizador_pulso_conexion':
    case 'temporizador_pulso_desconexion':
      return [t1('Duración del pulso')]
    default:
      return [t1('Tiempo')]
  }
}

/** Cómo se acciona un sensor: tocándolo o solo, según una variable global de la simulación. */
function AjusteSensor({ c, cambiar, forma }: { c: Componente; cambiar: Props['cambiar']; forma: string }) {
  const p = c.parametros ?? {}
  const medido = sensorMedido(p)
  const info = medido ? infoVariable(p.variable) : undefined
  const poner = (nuevo: typeof p) => cambiar((e) => cambiarParametros(e, c.id, nuevo))
  const numeroDe = (v: string) => leerNumero(v)
  return (
    <>
      <label>
        Se acciona
        <select
          value={medido ? p.variable : 'manual'}
          onChange={(ev) => poner(ev.target.value === 'manual' ? sensorManual(p) : medirVariable(p, ev.target.value))}
        >
          <option value="manual">Tocándolo (a mano)</option>
          {VARIABLES.map((v) => (
            <option key={v.nombre} value={v.nombre}>
              Según {v.rotulo.toLowerCase()}{v.nombre === variableSugerida(forma) ? ' (sugerida)' : ''}
            </option>
          ))}
        </select>
      </label>
      {info && (
        <>
          <label>
            Se acciona cuando
            <select value={p.sentido === 'baja' ? 'baja' : 'sube'} onChange={(ev) => poner({ ...p, sentido: ev.target.value })}>
              <option value="sube">sube hasta la consigna</option>
              <option value="baja">baja hasta la consigna</option>
            </select>
          </label>
          <label>
            Consigna ({info.unidad})
            <Campo
              key={`consigna-${c.id}-${info.nombre}`}
              valor={numero(p.consigna ?? info.consigna)}
              aplicar={(v) => {
                const n = numeroDe(v)
                if (n !== null) poner({ ...p, consigna: n })
              }}
              validar={(v) => (numeroDe(v) !== null ? null : 'Poné un número.')}
              inputMode="decimal"
            />
          </label>
          <label>
            Histéresis ({info.unidad})
            <Campo
              key={`histeresis-${c.id}-${info.nombre}`}
              valor={numero(p.histeresis ?? 0)}
              aplicar={(v) => {
                const n = numeroDe(v)
                if (n !== null) poner({ ...p, histeresis: Math.abs(n) })
              }}
              validar={(v) => {
                const n = numeroDe(v)
                return n !== null && n >= 0 ? null : 'Poné un número mayor o igual a 0.'
              }}
              inputMode="decimal"
            />
          </label>
          <small className="sub">Con histéresis, el sensor se suelta recién cuando la variable vuelve esa cantidad por detrás de la consigna. Cambiá la variable desde la barra de simulación.</small>
        </>
      )}
    </>
  )
}

export function Propiedades({ esquema, seleccion, cambiar, rotar, borrar, ayuda }: Props) {
  if (!seleccion) {
    return (
      <aside className="propiedades">
        <p className="vacio">Elegí un componente o un cable del dibujo para ver y cambiar sus propiedades.</p>
        {ayuda && (
          <button className="enlace" onClick={ayuda}>
            Cómo se usa y atajos →
          </button>
        )}
      </aside>
    )
  }

  if (seleccion.tipo === 'grupo') {
    const n = seleccion.componentes.filter((id) => !esquema.componentes.find((c) => c.id === id && c.tipo === 'borne')).length
    return (
      <aside className="propiedades">
        <h3>Selección</h3>
        <p>
          {n} {n === 1 ? 'componente' : 'componentes'} y {seleccion.cables.length} {seleccion.cables.length === 1 ? 'cable' : 'cables'}
        </p>
        <small className="sub">Arrastrá cualquiera de los elegidos (o usá las flechas) para mover todo junto. Shift + clic suma o saca uno. Ctrl+C / Ctrl+V copia y pega, Ctrl+D duplica.</small>
        <div className="fila chica">
          <button onClick={rotar}>Rotar todo (R)</button>
          <button className="peligro" onClick={borrar}>Borrar todo (Supr)</button>
        </div>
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
          {!!w.puntos?.length && <button onClick={() => cambiar((e) => enderezar(e, w.id))}>Enderezar</button>}
          <button className="peligro" onClick={borrar}>Borrar cable</button>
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
          <button className="peligro" onClick={borrar}>Borrar (Supr)</button>
        </div>
      </aside>
    )
  }
  const opcionesVincula = contactores(esquema)
  const vincula = c.parametros?.vincula ?? []

  return (
    <aside className="propiedades">
      <header className="cabecera-prop">
        <span className="miniatura">
          <Icono def={def} />
        </span>
        <div>
          <strong>{def.rotulo}</strong>
          <span className="mono">{c.nombre}</span>
        </div>
      </header>
      <label>
        Designación
        <Campo
          key={`nombre-${c.id}`}
          valor={c.nombre}
          aplicar={(v) => cambiar((e) => renombrar(e, c.id, v))}
          validar={(v) => errorNombre(esquema, c.id, v)}
          autoCapitalize="characters"
        />
      </label>
      {def.enlaza && <small className="sub">Los símbolos con la misma designación son el mismo aparato.</small>}

      {def.tipo === 'sensor' && def.forma.startsWith('sensor_') && (
        <label>
          Contacto
          <select
            value={def.forma.endsWith('_nc') ? 'nc' : 'na'}
            onChange={(ev) => cambiar((e) => cambiarContactoSensor(e, c.id, ev.target.value === 'nc'))}
          >
            <option value="na">Normal abierto (NA)</option>
            <option value="nc">Normal cerrado (NC)</option>
          </select>
        </label>
      )}

      {def.tipo === 'sensor' && def.forma.startsWith('sensor_') && <AjusteSensor c={c} cambiar={cambiar} forma={def.forma} />}

      {esNumerable(def) && (
        <label>
          Número de contacto
          <Campo
            key={`numero-${c.id}`}
            valor={(c.bornes?.[0] ?? '')[0] ?? ''}
            aplicar={(v) => cambiar((e) => renumerar(e, c.id, Number(v)))}
            validar={(v) => errorNumero(esquema, c.id, v)}
            inputMode="numeric"
            maxLength={1}
          />
        </label>
      )}

      {c.bornes && c.bornes.length > 0 && (
        <div className="campo-bornes">
          <span>Bornes</span>
          <div>
            {c.bornes.map((b) => (
              <code key={b}>{b}</code>
            ))}
          </div>
        </div>
      )}

      {def.tipo.startsWith('temporizador_') &&
        etiquetasTiempo(def.tipo).map(({ clave, etiqueta, defecto }) => (
          <label key={clave}>
            {etiqueta}
            <Campo
              key={`${clave}-${c.id}`}
              valor={formatoTiempo(c.parametros?.[clave] ?? defecto(c.parametros?.retardoMs))}
              aplicar={(v) => {
                const ms = leerTiempo(v)
                if (ms !== null) cambiar((e) => cambiarParametros(e, c.id, { ...c.parametros, [clave]: ms }))
              }}
              validar={(v) =>
                leerTiempo(v) !== null ? null : 'Poné un tiempo entre 0 y 3600 s. Sin unidad son segundos; para milisegundos escribí «250 ms».'
              }
              inputMode="text"
            />
          </label>
        ))}

      {def.tipo === 'contador' && (
        <label>
          Cuenta (pulsos)
          <Campo
            key={`cuenta-${c.id}`}
            valor={String(c.parametros?.cuenta ?? 10)}
            aplicar={(v) => cambiar((e) => cambiarParametros(e, c.id, { ...c.parametros, cuenta: Math.round(Number(v)) }))}
            validar={(v) => {
              const n = Number(v)
              return v.trim() && Number.isInteger(n) && n >= 1 && n <= 9999 ? null : 'Poné una cuenta entera entre 1 y 9999.'
            }}
            inputMode="numeric"
          />
          <small className="sub">Cuenta cada vez que la entrada (A1-A2 o E) recibe tensión; R1-R2 (o R) lo pone en cero. En la versión con bobina sus contactos son 13-14 (NA) y 11-12 (NC).</small>
        </label>
      )}

      {(def.forma === 'bobina' || def.forma === 'bobina_temporizada' || def.forma === 'contador' || def.forma === 'piloto') && (
        <label>
          Tensión nominal
          <select
            value={c.parametros?.tensionNominal ?? 220}
            onChange={(ev) => {
              const v = Number(ev.target.value)
              cambiar((e) => cambiarParametros(e, c.id, { ...c.parametros, tensionNominal: v === 220 ? undefined : v }))
            }}
          >
            <option value={220}>220 Vca</option>
            <option value={24}>24 Vcc</option>
          </select>
        </label>
      )}

      {def.forma === 'motor' && (
        <label>
          Velocidad nominal (rpm)
          <Campo
            key={`rpm-${c.id}`}
            valor={String(c.parametros?.rpm ?? RPM_POR_DEFECTO)}
            aplicar={(v) => {
              const n = Math.round(Number(v))
              cambiar((e) => cambiarParametros(e, c.id, { ...c.parametros, rpm: n === RPM_POR_DEFECTO ? undefined : n }))
            }}
            validar={(v) => {
              const n = Number(v)
              return v.trim() && Number.isInteger(n) && n >= 1 && n <= 10000 ? null : 'Poné las rpm de chapa, entre 1 y 10000.'
            }}
            inputMode="numeric"
          />
          <small className="sub">La de la chapa del motor. Típicas a 50 Hz: 2900 (2 polos), 1450 (4), 960 (6).</small>
        </label>
      )}

      {def.forma === 'piloto' && (
        <label>
          Color
          <select
            value={c.parametros?.color ?? ''}
            onChange={(ev) => {
              const v = ev.target.value
              cambiar((e) => cambiarParametros(e, c.id, { ...c.parametros, color: v || undefined }))
            }}
          >
            <option value="">Sin indicar</option>
            {Object.entries(COLORES).map(([nombre, { codigo }]) => (
              <option key={nombre} value={nombre}>
                {nombre[0].toUpperCase() + nombre.slice(1)} ({codigo})
              </option>
            ))}
          </select>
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
                cambiar((e) => cambiarParametros(e, c.id, { ...c.parametros, vincula: nueva }))
              }}
            >
              <option value="">—</option>
              {opcionesVincula
                .filter((n) => n !== vincula[1 - i])
                .map((n) => (
                  <option key={n}>{n}</option>
                ))}
            </select>
          </label>
        ))}
      {def.tipo === 'enclavamiento_mecanico' &&
        (vincula.length !== 2 || vincula.some((n) => !opcionesVincula.includes(n)) || vincula[0] === vincula[1]) && (
          <small className="error">
            {opcionesVincula.length < 2
              ? 'Hacen falta dos contactores dibujados para este enclavamiento.'
              : 'Elegí dos contactores distintos.'}
          </small>
        )}

      <div className="fila chica">
        <button onClick={rotar}>Rotar (R)</button>
        <button className="peligro" onClick={borrar}>Borrar (Supr)</button>
      </div>
    </aside>
  )
}
