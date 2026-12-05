import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { ChevronsLeft, ChevronsRight, Cable, Cpu, Gauge, HelpCircle, LayoutGrid, Lightbulb, Palette, Pin, PinOff, Radar, Shield, SlidersHorizontal, Timer, ToggleLeft, ToggleRight, Zap, type LucideIcon } from 'lucide-react'
import type { Esquema } from '../motor-pkg/motor.js'
import { useSimulacion } from '../useSimulacion'
import { BarraFlotante } from '../shell/BarraFlotante'
import { BarraSimulacion } from '../shell/BarraSimulacion'
import type { Objetivo } from '../shell/avisos'
import { BarraSuperior, type PestanaApp } from '../shell/BarraSuperior'
import { Bienvenida } from '../shell/Bienvenida'
import { useLayout, usePanel } from '../shell/layout'
import { LayoutProvider } from '../shell/LayoutProvider'
import { Ayuda } from '../shell/Ayuda'
import { CabeceraPanel, PanelLateral, Riel, type ItemRiel } from '../shell/PanelLateral'
import { BotonIcono } from '../shell/ui'
import { cn } from '../shell/utils'
import { useIsMobile } from '../shell/useIsMobile'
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
  cambiarColorDibujo,
  copiar,
  esquemaVacio,
  leerEsquema,
  moverGrupo,
  pegar,
  rotar,
  rotarGrupo,
  type Recorte,
} from './estado'
import { Lienzo, type Cableado } from './Lienzo'
import { ESCALA_MAX, ESCALA_MIN, vistaQueEncuadra, type Vista } from './vista'
import { comoGrupo, seleccionDe, type Seleccion } from './seleccion'
import { Paleta } from './Paleta'
import { PanelColor } from './PanelColor'
import { Campo, Propiedades } from './Propiedades'
import { CATEGORIAS, G, ajustar, caja, simbolo } from './simbolos'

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

const TODO = '__todo'
const ICONO_CATEGORIA: Record<string, LucideIcon> = {
  Alimentación: Zap,
  Protecciones: Shield,
  Mando: ToggleLeft,
  Contactos: ToggleRight,
  Sensores: Radar,
  'Contactores y relés': Cpu,
  Temporizadores: Timer,
  Señalización: Lightbulb,
  Motores: Gauge,
  Cables: Cable,
}
const RIEL_PALETA: ItemRiel[] = [
  { id: TODO, icono: LayoutGrid, etiqueta: 'Todos los componentes' },
  ...CATEGORIAS.map((c) => ({ id: c, icono: ICONO_CATEGORIA[c] ?? Cpu, etiqueta: c })),
]
type VistaDerecha = 'propiedades' | 'color' | 'ayuda'
const RIEL_DERECHO: ItemRiel[] = [
  { id: 'propiedades', icono: SlidersHorizontal, etiqueta: 'Propiedades' },
  { id: 'color', icono: Palette, etiqueta: 'Color de los componentes' },
  { id: 'ayuda', icono: HelpCircle, etiqueta: 'Ayuda y atajos' },
]

interface PropsEditor {
  /** Pestaña de la app. Con `ejemplos` el editor queda montado pero oculto (no se pierde el deshacer). */
  pestana: PestanaApp
  onPestana: (p: PestanaApp) => void
  oscuro: boolean
  onTema: () => void
  /** Contenido de la pestaña Ejemplos. */
  ejemplos: ReactNode
  /** Esquema que se abre reemplazando el dibujo (se puede deshacer). */
  abrir?: Apertura
}

export function Editor(p: PropsEditor) {
  return (
    <LayoutProvider activo={p.pestana === 'editor'}>
      <EditorInterno {...p} />
    </LayoutProvider>
  )
}

function EditorInterno({ pestana, onPestana, oscuro, onTema, ejemplos, abrir = null }: PropsEditor) {
  const activo = pestana === 'editor'
  const movil = useIsMobile()
  const { enfoque, registrarAtajos } = useLayout()
  const paleta = usePanel('paleta', { abierto: true, ancho: 320 })
  const propiedades = usePanel('propiedades', { abierto: false, ancho: 340 })
  const panelSim = usePanel('simulacion', { abierto: false, ancho: 220 }, [120, 520])
  const [fijado, setFijado] = useState(false)
  const [vistaPaleta, setVistaPaleta] = useState<string>(TODO)
  const [vistaDer, setVistaDer] = useState<VistaDerecha>('propiedades')
  const [bienvenida, setBienvenida] = useState(() => {
    try {
      return localStorage.getItem('overa.bienvenida') !== '1'
    } catch {
      return false
    }
  })
  const cerrarBienvenida = () => {
    setBienvenida(false)
    try {
      localStorage.setItem('overa.bienvenida', '1')
    } catch {
      // Sin almacenamiento: vuelve a aparecer, no pasa nada.
    }
  }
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
    const t = setTimeout(() => setAviso(null), Math.max(5000, aviso.texto.length * 70))
    return () => clearTimeout(t)
  }, [aviso])
  const repetidos = useMemo(() => bornesRepetidos(esquema), [esquema])
  const marcados = useMemo(() => new Set(repetidos.flatMap((r) => r.ids)), [repetidos])
  const accionesArchivo = useRef<{ guardar: () => void; abrir: () => void } | null>(null)
  const sim = useSimulacion(esquema, simulando, !activo)

  const { setAbierto: cerrarPaleta } = paleta
  const { setAbierto: abrirPropiedades } = propiedades
  // En el celular los paneles tapan el lienzo: empiezan cerrados.
  useEffect(() => {
    if (!movil) return
    cerrarPaleta(false)
    abrirPropiedades(false)
  }, [movil, cerrarPaleta, abrirPropiedades])
  // Propiedades se abre sola al elegir algo y se cierra al soltar, salvo que esté fijado o se esté viendo la ayuda.
  const hayEleccion = seleccion !== null
  const habiaEleccion = useRef(hayEleccion)
  const vistaDerRef = useRef(vistaDer)
  useEffect(() => {
    vistaDerRef.current = vistaDer
  }, [vistaDer])
  useEffect(() => {
    const antes = habiaEleccion.current
    habiaEleccion.current = hayEleccion
    if (movil) return
    if (hayEleccion && !antes) abrirPropiedades(true)
    else if (!hayEleccion && antes && !fijado && vistaDerRef.current === 'propiedades') abrirPropiedades(false)
  }, [hayEleccion, fijado, movil, abrirPropiedades])
  // Con algo elegido se ven sus propiedades, aunque antes estuviera la ayuda.
  // Color: a quiénes se aplica y qué color tienen hoy (si todos comparten el mismo).
  const idsElegidos = comoGrupo(seleccion).componentes
  const aPintar = idsElegidos.length ? esquema.componentes.filter((c) => idsElegidos.includes(c.id)) : esquema.componentes
  const colores = aPintar.map((c) => c.parametros?.colorDibujo)
  const colorActual = colores.length && colores.every((x) => x === colores[0]) ? colores[0] : undefined
  const vistaActual: VistaDerecha = hayEleccion && vistaDer !== 'color' ? 'propiedades' : vistaDer

  const alternarPropiedades = useCallback(() => {
    if (propiedades.abierto && vistaActual === 'propiedades') propiedades.setAbierto(false)
    else {
      setVistaDer('propiedades')
      propiedades.setAbierto(true)
    }
  }, [propiedades, vistaActual])
  // Celular: una sola hoja a la vez; tocar el botón de la vista abierta la cierra.
  const abrirVistaMovil = (v: VistaDerecha) => {
    paleta.setAbierto(false)
    if (propiedades.abierto && vistaActual === v) propiedades.setAbierto(false)
    else {
      setVistaDer(v)
      propiedades.setAbierto(true)
    }
  }
  const elegirRielIzquierdo = (id: string) => {
    if (paleta.abierto && vistaPaleta === id) paleta.setAbierto(false)
    else {
      setVistaPaleta(id)
      paleta.setAbierto(true)
    }
  }
  const elegirRielDerecho = (id: string) => {
    const v = id as VistaDerecha
    if (propiedades.abierto && vistaActual === v) {
      setFijado(false)
      propiedades.setAbierto(false)
    } else {
      setVistaDer(v)
      propiedades.setAbierto(true)
    }
  }
  useEffect(() => {
    registrarAtajos({ a: paleta.alternar, p: alternarPropiedades, s: panelSim.alternar })
  }, [registrarAtajos, paleta.alternar, alternarPropiedades, panelSim.alternar])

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
  // Tocar un aviso de la simulación elige en el dibujo los aparatos y cables a los que se refiere.
  const resaltar = (o: Objetivo) => {
    const componentes = esquema.componentes.filter((c) => o.nombres.includes(c.nombre)).map((c) => c.id)
    const cables = esquema.cables.filter((w) => o.cables.includes(w.id)).map((w) => w.id)
    setSeleccion(seleccionDe({ componentes, cables }))
  }
  const encuadrar = () => {
    const r = contenedor.current?.getBoundingClientRect()
    if (!r?.width) return // oculto: se encuadra al mostrarse
    setVista(vistaQueEncuadra(esquema, r.width, r.height))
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

  const alternarSimulacion = () => {
    setSimulando(!simulando)
    setSeleccion(null)
    setCableando(null)
  }

  const titulo = (
    <Campo
      className={cn(
        'rr h-9 min-w-0 text-[15px] font-medium outline-hidden hover:border-border focus:border-acento',
        movil ? 'w-full text-left' : 'w-[min(320px,38vw)] flex-none text-center',
      )}
      valor={esquema.titulo ?? ''}
      aplicar={(v) => actualizar((e) => ({ ...e, titulo: v.trim() || 'Esquema nuevo' }))}
      aria-label="Título del esquema"
      disabled={simulando}
    />
  )

  return (
    <div className={cn('shell editor flex h-dvh flex-col overflow-hidden bg-background text-foreground', simulando && 'simulando')}>
      <BarraSuperior
        archivo={<MenuArchivo esquema={esquema} abrir={abrirEsquema} nuevo={nuevo} lienzo={lienzoParaExportar} avisar={avisar} accionesRef={accionesArchivo} />}
        titulo={titulo}
        pestana={pestana}
        onPestana={onPestana}
        oscuro={oscuro}
        onTema={onTema}
        onAyuda={() => abrirVistaMovil('ayuda')}
        onColor={() => abrirVistaMovil('color')}
        simulando={simulando}
        onSimular={alternarSimulacion}
        sinSimular={!activo}
        conTitulo={activo}
        movil={movil}
      />

      {!activo && (
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="mx-auto max-w-[900px] px-4 pt-4 pb-10 leading-normal">{ejemplos}</div>
        </div>
      )}

      <div className={cn('relative min-h-0 flex-1', activo ? 'flex' : 'hidden')}>
        {!movil && <Riel lado="izq" items={RIEL_PALETA} activo={paleta.abierto ? vistaPaleta : null} onElegir={elegirRielIzquierdo} oculto={enfoque || simulando} />}

        <div
          className="relative min-w-0 flex-1 overflow-hidden bg-background"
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
          <div className="absolute top-3 left-1/2 z-10 -translate-x-1/2">
            <BarraFlotante
              editable={!simulando}
              puedeDeshacer={historia.pasado.length > 0}
              puedeRehacer={historia.futuro.length > 0}
              hayAlgoElegido={seleccion !== null}
              zoom={Math.round(vista.escala * 100)}
              onDeshacer={deshacer}
              onRehacer={rehacer}
              onRotar={rotarSeleccion}
              onBorrar={borrarSeleccion}
              onZoomMenos={() => zoom(1 / 1.25)}
              onZoomMas={() => zoom(1.25)}
              onEncuadrar={encuadrar}
              onPaleta={movil ? () => (propiedades.setAbierto(false), paleta.alternar()) : undefined}
              onPropiedades={movil ? () => abrirVistaMovil('propiedades') : undefined}
              movil={movil}
            />
          </div>
          {aviso && (
            <span className="aviso-archivo anim-fundido absolute top-14 right-3 z-10" role="status" key={aviso.n}>
              {aviso.texto}
            </span>
          )}
          {!simulando && repetidos.length > 0 && (
            <ul className="avisos-dibujo absolute top-14 left-1/2 z-10 max-w-[92%] -translate-x-1/2" role="status">
              {repetidos.map((r) => (
                <li key={r.nombre}>⚠ {avisoRepetidos(r)}</li>
              ))}
            </ul>
          )}
          {cableando &&
            (movil ? (
              <div className="anim-fundido absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-2 rounded-full border bg-panel py-1.5 pr-1.5 pl-4 text-[14px] shadow-xl">
                <span className="whitespace-nowrap">Tocá otro borne</span>
                <button type="button" className="rr h-10 shrink-0 rounded-full bg-[#d6336c] px-4 font-medium text-white" onClick={() => setCableando(null)}>
                  Cancelar
                </button>
              </div>
            ) : (
              <p className="cartel">
                Tocá el fondo para hacer un quiebre, y un borne o un cable para terminar (Esc o Supr lo descarta)
                <button onClick={() => setCableando(null)} title="Descartar el cable a medio hacer">
                  ✕ Descartar
                </button>
              </p>
            ))}
          {simulando && (
            <div className="absolute bottom-3 left-3 z-10 max-w-[92%]">
              <Leyenda estado={sim.estado} />
            </div>
          )}
          {enfoque && (
            <div className="anim-fundido absolute top-14 left-1/2 z-10 -translate-x-1/2 rounded-[10px] border bg-panel px-2 py-1 text-[11.5px] text-muted-foreground">
              Modo enfoque · tocá <span className="font-mono">Tab</span> para volver
            </div>
          )}
          {bienvenida && !simulando && (
            <div className="absolute bottom-6 left-1/2 z-[15] -translate-x-1/2">
              <Bienvenida onCerrar={cerrarBienvenida} onEjemplos={() => onPestana('ejemplos')} />
            </div>
          )}
          <PanelLateral lado="izq" panel={paleta} oculto={enfoque || simulando} movil={movil}>
            <CabeceraPanel titulo={vistaPaleta === TODO || movil ? 'Componentes' : vistaPaleta}>
              <BotonIcono etiqueta="Plegar (A)" onClick={() => paleta.setAbierto(false)}>
                <ChevronsLeft className="h-5 w-5" />
              </BotonIcono>
            </CabeceraPanel>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              <Paleta
                categoria={movil || vistaPaleta === TODO ? null : vistaPaleta}
                agregar={(id) => {
                  agregarSimbolo(id)
                  if (movil) paleta.setAbierto(false)
                }}
              />
            </div>
          </PanelLateral>
          <PanelLateral lado="der" panel={propiedades} oculto={enfoque || simulando} movil={movil}>
            <CabeceraPanel titulo={vistaActual === 'ayuda' ? 'Ayuda y atajos' : vistaActual === 'color' ? 'Color' : 'Propiedades'}>
              {!movil && vistaActual === 'propiedades' && (
                <BotonIcono etiqueta={fijado ? 'Soltar el panel' : 'Fijar el panel'} activo={fijado} onClick={() => setFijado(!fijado)}>
                  {fijado ? <PinOff className="h-5 w-5" /> : <Pin className="h-5 w-5" />}
                </BotonIcono>
              )}
              <BotonIcono
                etiqueta="Plegar (P)"
                onClick={() => {
                  setFijado(false)
                  propiedades.setAbierto(false)
                }}
              >
                <ChevronsRight className="h-5 w-5" />
              </BotonIcono>
            </CabeceraPanel>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {vistaActual === 'ayuda' ? (
                <Ayuda />
              ) : vistaActual === 'color' ? (
                <PanelColor
                  elegidos={idsElegidos.length}
                  total={esquema.componentes.length}
                  actual={colorActual}
                  aplicar={(color, alcance) =>
                    actualizar((e) => cambiarColorDibujo(e, alcance === 'todos' ? e.componentes.map((c) => c.id) : idsElegidos, color))
                  }
                />
              ) : (
                <Propiedades esquema={esquema} seleccion={seleccion} cambiar={actualizar} rotar={rotarSeleccion} borrar={borrarSeleccion} ayuda={() => setVistaDer('ayuda')} />
              )}
            </div>
          </PanelLateral>
        </div>

        {!movil && <Riel lado="der" items={RIEL_DERECHO} activo={propiedades.abierto ? vistaActual : null} onElegir={elegirRielDerecho} oculto={enfoque || simulando} />}
      </div>

      {activo && <BarraSimulacion sim={sim} simulando={simulando} expandido={panelSim.abierto} altura={panelSim.ancho} onAlternar={panelSim.alternar} onAltura={panelSim.setAncho} movil={movil} onResaltar={resaltar} />}
    </div>
  )
}
