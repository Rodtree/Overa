import { useCallback, useEffect, useRef, useState } from 'react'
import type { Esquema } from '../motor-pkg/motor.js'
import { PanelSimulacion } from '../PanelSimulacion'
import { agregar, borrar, borrarCable, esquemaVacio, leerEsquema, posicionesBornes, rotar } from './estado'
import { ESCALA_MAX, ESCALA_MIN, Lienzo, type Cableado, type Seleccion, type Vista } from './Lienzo'
import { Paleta } from './Paleta'
import { Propiedades } from './Propiedades'
import { G, ajustar, caja, simbolo } from './simbolos'

const CLAVE_BORRADOR = 'overa.borrador'

function cargarBorrador(): Esquema {
  try {
    return leerEsquema(localStorage.getItem(CLAVE_BORRADOR)) ?? esquemaVacio()
  } catch {
    return esquemaVacio()
  }
}

interface Historia {
  pasado: Esquema[]
  presente: Esquema
  futuro: Esquema[]
}

const MAX_HISTORIA = 100

export function Editor() {
  const [historia, setHistoria] = useState<Historia>(() => ({ pasado: [], presente: cargarBorrador(), futuro: [] }))
  const [seleccion, setSeleccion] = useState<Seleccion>(null)
  const [cableando, setCableando] = useState<Cableado>(null)
  const [vista, setVista] = useState<Vista>({ ox: 80, oy: 40, escala: 1 })
  const [simulando, setSimulando] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const esquema = historia.presente

  // Borrador automático: si se cierra la pestaña, el dibujo sigue ahí.
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(esquema))
    } catch {
      // Sin almacenamiento (modo privado): el editor funciona igual.
    }
  }, [esquema])

  const cambiar = useCallback((e: Esquema, registrar = true) => {
    setHistoria((h) =>
      registrar
        ? { pasado: [...h.pasado, h.presente].slice(-MAX_HISTORIA), presente: e, futuro: [] }
        : { ...h, presente: e },
    )
  }, [])

  /** Cambio sobre el esquema más reciente, con deshacer. Lo usa el panel de propiedades. */
  const actualizar = useCallback((f: (e: Esquema) => Esquema) => {
    setHistoria((h) => {
      const e = f(h.presente)
      return e === h.presente ? h : { pasado: [...h.pasado, h.presente].slice(-MAX_HISTORIA), presente: e, futuro: [] }
    })
  }, [])

  const deshacer = useCallback(() => {
    setHistoria((h) =>
      h.pasado.length ? { pasado: h.pasado.slice(0, -1), presente: h.pasado[h.pasado.length - 1], futuro: [h.presente, ...h.futuro] } : h,
    )
    setSeleccion(null)
    setCableando(null)
  }, [])

  const rehacer = useCallback(() => {
    setHistoria((h) => (h.futuro.length ? { pasado: [...h.pasado, h.presente], presente: h.futuro[0], futuro: h.futuro.slice(1) } : h))
    setSeleccion(null)
    setCableando(null)
  }, [])

  const borrarSeleccion = useCallback(() => {
    if (!seleccion) return
    cambiar(seleccion.tipo === 'componente' ? borrar(esquema, seleccion.id) : borrarCable(esquema, seleccion.id))
    setSeleccion(null)
  }, [seleccion, esquema, cambiar])

  const rotarSeleccion = useCallback(() => {
    if (seleccion?.tipo === 'componente') cambiar(rotar(esquema, seleccion.id))
  }, [seleccion, esquema, cambiar])

  // El componente nuevo aparece en el centro de lo que se ve, sin taparse con otro.
  const agregarSimbolo = (simboloId: string) => {
    const r = contenedor.current?.getBoundingClientRect()
    const w = r?.width ?? 600
    const h = r?.height ?? 400
    let x = ajustar((w / 2 - vista.ox) / vista.escala)
    const y = ajustar((h / 3 - vista.oy) / vista.escala)
    const def = simbolo(simboloId)
    if (!def) return
    const k = caja(def)
    // Corre el nuevo a la derecha mientras se pise con otro (con un margen de 2 cuadros para los rótulos).
    const pisa = (nx: number) =>
      esquema.componentes.some((c) => {
        const o = simbolo(c.simbolo)
        if (!o) return false
        const ko = caja(o)
        const ax0 = nx + (k.x - 1) * G
        const ax1 = nx + (k.x + k.w + 1) * G
        const bx0 = c.x + (ko.x - 1) * G
        const bx1 = c.x + (ko.x + ko.w + 1) * G
        const ay0 = y + k.y * G
        const ay1 = y + (k.y + Math.max(k.h, 1)) * G
        const by0 = c.y + ko.y * G
        const by1 = c.y + (ko.y + Math.max(ko.h, 1)) * G
        return ax0 < bx1 && bx0 < ax1 && ay0 < by1 && by0 < ay1
      })
    while (pisa(x)) x += G
    const [nuevo, id] = agregar(esquema, simboloId, x, y)
    cambiar(nuevo)
    setSeleccion({ tipo: 'componente', id })
    setCableando(null)
  }

  const zoom = (factor: number) => {
    const r = contenedor.current?.getBoundingClientRect()
    const cx = (r?.width ?? 600) / 2
    const cy = (r?.height ?? 400) / 2
    const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, vista.escala * factor))
    setVista({ escala, ox: cx - ((cx - vista.ox) * escala) / vista.escala, oy: cy - ((cy - vista.oy) * escala) / vista.escala })
  }

  /** Ajusta el zoom para ver todo el dibujo. */
  const encuadrar = () => {
    const puntos = esquema.componentes.flatMap((c) => [{ x: c.x, y: c.y }, ...posicionesBornes(c).map((b) => b.p)])
    const r = contenedor.current?.getBoundingClientRect()
    if (!puntos.length || !r) return setVista({ ox: 80, oy: 40, escala: 1 })
    const x0 = Math.min(...puntos.map((p) => p.x)) - 3 * G
    const x1 = Math.max(...puntos.map((p) => p.x)) + 3 * G
    const y0 = Math.min(...puntos.map((p) => p.y)) - 2 * G
    const y1 = Math.max(...puntos.map((p) => p.y)) + 2 * G
    const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, Math.min(r.width / (x1 - x0), r.height / (y1 - y0))))
    setVista({ escala, ox: (r.width - (x1 - x0) * escala) / 2 - x0 * escala, oy: (r.height - (y1 - y0) * escala) / 2 - y0 * escala })
  }

  // Al abrir, mostrar el borrador entero (en el celular podría quedar fuera de la pantalla).
  const encuadrarRef = useRef(encuadrar)
  useEffect(() => {
    encuadrarRef.current = encuadrar
  })
  useEffect(() => {
    if (esquema.componentes.length) encuadrarRef.current()
    // Solo al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const nuevo = () => {
    if (esquema.componentes.length && !confirm('¿Empezar un esquema nuevo? El dibujo actual se borra (podés deshacer).')) return
    cambiar(esquemaVacio())
    setSeleccion(null)
    setCableando(null)
  }

  // Atajos de teclado (no cuando se escribe en un campo).
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, select, textarea')) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) rehacer()
        else deshacer()
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        rehacer()
      } else if (simulando || ctrl || e.altKey) {
        return
      } else if (e.key === 'r' || e.key === 'R') {
        rotarSeleccion()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        borrarSeleccion()
      } else if (e.key === 'Escape') {
        setCableando(null)
        setSeleccion(null)
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [deshacer, rehacer, rotarSeleccion, borrarSeleccion, simulando])

  return (
    <div className={`editor ${simulando ? 'simulando' : ''}`}>
      <div className="fila barra">
        <input
          className="titulo"
          value={esquema.titulo}
          onChange={(e) => cambiar({ ...esquema, titulo: e.target.value }, false)}
          aria-label="Título del esquema"
          disabled={simulando}
        />
        <button
          className={`simular ${simulando ? 'elegido' : ''}`}
          onClick={() => {
            setSimulando(!simulando)
            setSeleccion(null)
            setCableando(null)
          }}
        >
          {simulando ? '■ Volver a editar' : '▶ Simular'}
        </button>
        {!simulando && (
          <>
            <button onClick={deshacer} disabled={!historia.pasado.length} title="Deshacer (Ctrl+Z)">
              ↶
            </button>
            <button onClick={rehacer} disabled={!historia.futuro.length} title="Rehacer (Ctrl+Y)">
              ↷
            </button>
            <button onClick={nuevo}>Nuevo</button>
          </>
        )}
        <span className="separador" />
        <button onClick={() => zoom(1 / 1.25)} title="Alejar">
          −
        </button>
        <button onClick={() => zoom(1.25)} title="Acercar">
          +
        </button>
        <button onClick={encuadrar} title="Ver todo el dibujo">
          Encuadrar
        </button>
      </div>

      <div className="area">
        {!simulando && <Paleta agregar={agregarSimbolo} />}
        <div className="marco" ref={contenedor}>
          <Lienzo
            esquema={esquema}
            seleccion={seleccion}
            vista={vista}
            editable={!simulando}
            setVista={setVista}
            setSeleccion={setSeleccion}
            cambiar={cambiar}
            cableando={cableando}
            setCableando={setCableando}
          />
          {cableando && <p className="cartel">Tocá el fondo para hacer un quiebre, y un borne o un cable para terminar (Esc cancela)</p>}
        </div>
        {!simulando && (
          <Propiedades
            esquema={esquema}
            seleccion={seleccion}
            cambiar={actualizar}
            rotar={rotarSeleccion}
            borrar={borrarSeleccion}
          />
        )}
      </div>

      {simulando && <PanelSimulacion esquema={esquema} />}
    </div>
  )
}
