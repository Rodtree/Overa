import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import type { Esquema } from '../motor-pkg/motor.js'
import { PanelSimulacion } from '../PanelSimulacion'
import { useSimulacion } from '../useSimulacion'
import { Leyenda } from './Leyenda'
import { MenuArchivo } from './MenuArchivo'
import { reacomodar } from './rutear'
import {
  agregar,
  avisoRepetidos,
  borrar,
  bornesRepetidos,
  borrarCable,
  borrarGrupo,
  copiar,
  esquemaVacio,
  leerEsquema,
  moverGrupo,
  pegar,
  posicionesBornes,
  rotar,
  rotarGrupo,
  type Recorte,
} from './estado'
import { ESCALA_MAX, ESCALA_MIN, Lienzo, type Cableado, type Vista } from './Lienzo'
import { comoGrupo, seleccionDe, type Seleccion } from './seleccion'
import { Paleta } from './Paleta'
import { Campo, Propiedades } from './Propiedades'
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

/** Un cambio que no cambia nada no ocupa un paso de deshacer. */
const igual = (a: Esquema, b: Esquema) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Pedido de abrir un esquema en el editor; `n` cambia en cada pedido. */
export type Apertura = { esquema: Esquema; n: number } | null

/**
 * `activo`: la pestaña Editor está a la vista (si no, los atajos de teclado no actúan).
 * `abrir`: esquema que se abre reemplazando el dibujo (se puede deshacer).
 */
export function Editor({ activo, abrir = null }: { activo: boolean; abrir?: Apertura }) {
  const [historia, setHistoria] = useState<Historia>(() => ({ pasado: [], presente: cargarBorrador(), futuro: [] }))
  const [seleccion, setSeleccion] = useState<Seleccion>(null)
  const [cableando, setCableando] = useState<Cableado>(null)
  const [vista, setVista] = useState<Vista>({ ox: 80, oy: 40, escala: 1 })
  const [simulando, setSimulando] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const esquema = historia.presente
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null)
  const avisar = useCallback((texto: string) => setAviso((a) => ({ texto, n: (a?.n ?? 0) + 1 })), [])
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 5000)
    return () => clearTimeout(t)
  }, [aviso])
  const repetidos = useMemo(() => bornesRepetidos(esquema), [esquema])
  const marcados = useMemo(() => new Set(repetidos.flatMap((r) => r.ids)), [repetidos])
  const accionesArchivo = useRef<{ guardar: () => void; abrir: () => void } | null>(null)
  const sim = useSimulacion(esquema, simulando, !activo)

  // Borrador automático: si se cierra la pestaña, el dibujo sigue ahí.
  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(esquema))
    } catch {
      // Sin almacenamiento (modo privado): el editor funciona igual.
    }
  }, [esquema])

  const cambiar = useCallback((e: Esquema, registrar = true) => {
    setHistoria((h) => {
      if (igual(e, h.presente)) return h
      return registrar ? { pasado: [...h.pasado, h.presente].slice(-MAX_HISTORIA), presente: e, futuro: [] } : { ...h, presente: e }
    })
  }, [])

  /** Cambio sobre el esquema más reciente, con deshacer. Lo usa el panel de propiedades. */
  const actualizar = useCallback((f: (e: Esquema) => Esquema) => {
    setHistoria((h) => {
      const e = f(h.presente)
      return igual(e, h.presente) ? h : { pasado: [...h.pasado, h.presente].slice(-MAX_HISTORIA), presente: e, futuro: [] }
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
    // Con un cable a medio hacer, Supr o Borrar lo descarta (no hace falta llegar a un borne).
    if (cableando) {
      setCableando(null)
      return
    }
    if (!seleccion) return
    cambiar(
      seleccion.tipo === 'grupo'
        ? borrarGrupo(esquema, seleccion)
        : seleccion.tipo === 'componente'
          ? borrar(esquema, seleccion.id)
          : borrarCable(esquema, seleccion.id),
    )
    setSeleccion(null)
    setCableando(null)
  }, [seleccion, esquema, cambiar, cableando])

  const rotarSeleccion = useCallback(() => {
    if (seleccion?.tipo === 'componente') cambiar(reacomodar(rotar(esquema, seleccion.id), [seleccion.id]))
    else if (seleccion?.tipo === 'grupo') cambiar(reacomodar(rotarGrupo(esquema, seleccion.componentes), seleccion.componentes))
  }, [seleccion, esquema, cambiar])

  // Portapapeles propio: cada pegado del mismo recorte se corre un poco más, para que no queden encimados.
  const recorte = useRef<{ r: Recorte; veces: number } | null>(null)
  const copiarSeleccion = useCallback(() => {
    const ids = comoGrupo(seleccion).componentes
    if (ids.length) recorte.current = { r: copiar(esquema, ids), veces: 0 }
  }, [seleccion, esquema])
  const pegarRecorte = useCallback(() => {
    const c = recorte.current
    if (!c?.r.componentes.length) return
    c.veces++
    const [nuevo, ids] = pegar(esquema, c.r, 2 * G * c.veces, 2 * G * c.veces)
    cambiar(nuevo)
    setCableando(null)
    const idsSet = new Set(ids)
    setSeleccion(
      seleccionDe({
        componentes: ids,
        cables: nuevo.cables.filter((w) => idsSet.has(w.desde.componente) && idsSet.has(w.hasta.componente)).map((w) => w.id),
      }),
    )
  }, [esquema, cambiar])

  /** Mueve lo elegido con las flechas. */
  const empujar = useCallback(
    (dx: number, dy: number) => {
      const ids = comoGrupo(seleccion).componentes
      if (ids.length) cambiar(reacomodar(moverGrupo(esquema, ids, dx, dy), ids))
    },
    [seleccion, esquema, cambiar],
  )

  // El componente nuevo aparece arriba al centro de lo que se ve, sin taparse con otro. Si no entra en la
  // fila, sigue en la de abajo.
  const agregarSimbolo = (simboloId: string) => {
    const r = contenedor.current?.getBoundingClientRect()
    const w = r?.width || 600
    const h = r?.height || 400
    const def = simbolo(simboloId)
    if (!def) return
    const k = caja(def)
    const izq = ajustar((2 * G - vista.ox) / vista.escala) - (k.x - 1) * G
    const der = (w - 2 * G - vista.ox) / vista.escala
    let x = ajustar((w / 2 - vista.ox) / vista.escala)
    let y = ajustar((h / 3 - vista.oy) / vista.escala)
    // Margen de un cuadro alrededor de cada caja, para los rótulos.
    const pisa = (nx: number, ny: number) =>
      esquema.componentes.some((c) => {
        const o = simbolo(c.simbolo)
        if (!o) return false
        const ko = caja(o)
        const ax0 = nx + (k.x - 1) * G
        const ax1 = nx + (k.x + k.w + 1) * G
        const bx0 = c.x + (ko.x - 1) * G
        const bx1 = c.x + (ko.x + ko.w + 1) * G
        const ay0 = ny + k.y * G
        const ay1 = ny + (k.y + Math.max(k.h, 1)) * G
        const by0 = c.y + ko.y * G
        const by1 = c.y + (ko.y + Math.max(ko.h, 1)) * G
        return ax0 < bx1 && bx0 < ax1 && ay0 < by1 && by0 < ay1
      })
    for (let i = 0; i < 2000 && pisa(x, y); i++) {
      x += G
      if (x + (k.x + k.w) * G > der) {
        x = izq
        y += 7 * G
      }
    }
    const [nuevo, id] = agregar(esquema, simboloId, x, y)
    cambiar(nuevo)
    setSeleccion({ tipo: 'componente', id })
    setCableando(null)
  }

  /** Soltar un símbolo arrastrado desde la lista: queda donde se soltó. */
  const soltarSimbolo = (e: DragEvent) => {
    const id = e.dataTransfer.getData('text/overa-simbolo')
    const r = contenedor.current?.getBoundingClientRect()
    if (!id || !r || simulando) return
    e.preventDefault()
    const x = ajustar((e.clientX - r.left - vista.ox) / vista.escala)
    const y = ajustar((e.clientY - r.top - vista.oy) / vista.escala)
    const [nuevo, nid] = agregar(esquema, id, x, y)
    if (!nid) return
    cambiar(nuevo)
    setSeleccion({ tipo: 'componente', id: nid })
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
    if (!r?.width) return // oculto: se encuadra al mostrarse
    if (!puntos.length) return setVista({ ox: 80, oy: 40, escala: 1 })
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
  // La primera vez que el editor se ve, encuadrar el borrador.
  const encuadrado = useRef(false)
  useEffect(() => {
    if (!activo || encuadrado.current) return
    encuadrado.current = true
    if (esquema.componentes.length) encuadrarRef.current()
    // Solo depende de que se muestre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo])

  // Abrir un esquema de afuera (un ejemplo): reemplaza el dibujo con un paso de deshacer y lo encuadra.
  const [abierto, setAbierto] = useState(abrir?.n)
  if (abrir && abrir.n !== abierto) {
    setAbierto(abrir.n)
    setHistoria((h) => ({ pasado: [...h.pasado, h.presente].slice(-MAX_HISTORIA), presente: structuredClone(abrir.esquema), futuro: [] }))
    setSeleccion(null)
    setCableando(null)
    setSimulando(false)
  }
  useEffect(() => {
    if (abierto === undefined || !activo) return
    encuadrado.current = true
    encuadrarRef.current()
    // Solo al abrir uno nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto])

  /** Abre un esquema (archivo, Mis esquemas): reemplaza el dibujo con un paso de deshacer y lo encuadra. */
  const [aEncuadrar, setAEncuadrar] = useState(0)
  const abrirEsquema = (e: Esquema) => {
    setHistoria((h) => ({ pasado: [...h.pasado, h.presente].slice(-MAX_HISTORIA), presente: e, futuro: [] }))
    setSeleccion(null)
    setCableando(null)
    setSimulando(false)
    setAEncuadrar((n) => n + 1)
  }
  useEffect(() => {
    if (aEncuadrar) encuadrarRef.current()
  }, [aEncuadrar])

  /** El SVG del lienzo para exportar: sin selección ni cable a medio hacer (espera a que se redibuje). */
  const lienzoParaExportar = async () => {
    setSeleccion(null)
    setCableando(null)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    return contenedor.current?.querySelector('svg.lienzo') as SVGSVGElement | null
  }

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
      if (!activo || simulando || t.closest('input, select, textarea')) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault()
        accionesArchivo.current?.guardar()
      } else if (ctrl && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        accionesArchivo.current?.abrir()
      } else if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) rehacer()
        else deshacer()
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        rehacer()
      } else if (ctrl && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        setCableando(null)
        setSeleccion(seleccionDe({ componentes: esquema.componentes.map((c) => c.id), cables: esquema.cables.map((w) => w.id) }))
      } else if (ctrl && e.key.toLowerCase() === 'c') {
        copiarSeleccion()
      } else if (ctrl && e.key.toLowerCase() === 'v') {
        pegarRecorte()
      } else if (ctrl && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        copiarSeleccion()
        pegarRecorte()
      } else if (ctrl || e.altKey) {
        return
      } else if (e.key.startsWith('Arrow') && seleccion) {
        e.preventDefault()
        const paso = e.shiftKey ? 5 * G : G
        const [dx, dy] = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key] ?? [0, 0]
        empujar(dx, dy)
      } else if (e.key === 'r' || e.key === 'R') {
        rotarSeleccion()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        borrarSeleccion()
      } else if (e.key === 'Escape') {
        // Con un cable a medio hacer, Esc solo lo descarta; si no, deselecciona.
        if (cableando) setCableando(null)
        else setSeleccion(null)
      }
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [deshacer, rehacer, rotarSeleccion, borrarSeleccion, copiarSeleccion, pegarRecorte, empujar, seleccion, simulando, activo, esquema, cableando])

  return (
    <div className={`editor ${simulando ? 'simulando' : ''}`}>
      <div className="fila barra">
        <Campo
          className="titulo"
          valor={esquema.titulo ?? ''}
          aplicar={(v) => actualizar((e) => ({ ...e, titulo: v.trim() || 'Esquema nuevo' }))}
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
          </>
        )}
        <MenuArchivo esquema={esquema} abrir={abrirEsquema} nuevo={nuevo} lienzo={lienzoParaExportar} avisar={avisar} accionesRef={accionesArchivo} />
        {aviso && (
          <span className="aviso-archivo" role="status" key={aviso.n}>
            {aviso.texto}
          </span>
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

      {!simulando && repetidos.length > 0 && (
        <ul className="avisos-dibujo" role="status">
          {repetidos.map((r) => (
            <li key={r.nombre}>⚠ {avisoRepetidos(r)}</li>
          ))}
        </ul>
      )}

      <div className="area">
        {!simulando && <Paleta agregar={agregarSimbolo} />}
        <div
          className="marco"
          ref={contenedor}
          onDragOver={(e) => e.dataTransfer.types.includes('text/overa-simbolo') && e.preventDefault()}
          onDrop={soltarSimbolo}
        >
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
            vivo={simulando ? sim : undefined}
            marcados={simulando ? undefined : marcados}
          />
          {cableando && (
            <p className="cartel">
              Tocá el fondo para hacer un quiebre, y un borne o un cable para terminar (Esc o Supr lo descarta)
              <button onClick={() => setCableando(null)} title="Descartar el cable a medio hacer">
                ✕ Descartar
              </button>
            </p>
          )}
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

      {simulando && <Leyenda estado={sim.estado} />}
      {simulando && <PanelSimulacion sim={sim} />}
    </div>
  )
}
