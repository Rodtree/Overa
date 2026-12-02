// Menú Archivo: guardar y abrir .ovc, Mis esquemas (en el navegador), link para compartir y exportar.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, FilePlus2, FileText, FolderOpen, FolderTree, ImageIcon, Link2, Save, Shapes, type LucideIcon } from 'lucide-react'
import type { Esquema } from '../motor-pkg/motor.js'
import {
  EXTENSION,
  aTexto,
  borrarGuardado,
  descargar,
  guardarEnNavegador,
  leerArchivo,
  linkDe,
  listarGuardados,
  nombreArchivo,
  type Guardado,
} from './archivo'
import { importarCad } from './cadesimu'
import { exportar, type Formato } from './exportar'

interface Props {
  esquema: Esquema
  /** Reemplaza el dibujo por otro esquema (con deshacer). */
  abrir: (e: Esquema) => void
  nuevo: () => void
  /** El SVG del lienzo, ya sin selección ni cable a medio hacer. */
  lienzo: () => Promise<SVGSVGElement | null>
  avisar: (mensaje: string) => void
  /** Para los atajos Ctrl+S y Ctrl+O. */
  accionesRef?: React.RefObject<{ guardar: () => void; abrir: () => void } | null>
}

function Item({ icono: Icono, atajo, onClick, children }: { icono: LucideIcon; atajo?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button role="menuitem" onClick={onClick}>
      <Icono className="h-4 w-4" aria-hidden />
      <span>{children}</span>
      {atajo && <kbd className="atajo">{atajo}</kbd>}
    </button>
  )
}

export function MenuArchivo({ esquema, abrir, nuevo, lienzo, avisar, accionesRef }: Props) {
  const menu = useRef<HTMLDetailsElement>(null)
  const elegirArchivo = useRef<HTMLInputElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const [guardados, setGuardados] = useState<Guardado[]>([])

  const cerrar = () => menu.current?.removeAttribute('open')

  // Tocar afuera o apretar Esc cierra el menú.
  useEffect(() => {
    const afuera = (e: Event) => {
      const m = menu.current
      if (m?.open && !m.contains(e.target as Node)) cerrar()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && cerrar()
    document.addEventListener('pointerdown', afuera)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', afuera)
      document.removeEventListener('keydown', esc)
    }
  }, [])

  const guardarArchivo = () => {
    cerrar()
    descargar(nombreArchivo(esquema.titulo), new Blob([aTexto(esquema)], { type: 'application/json' }))
    avisar(`Descargado ${nombreArchivo(esquema.titulo)}`)
  }

  const abrirArchivo = () => {
    cerrar()
    elegirArchivo.current?.click()
  }

  useEffect(() => {
    if (accionesRef) accionesRef.current = { guardar: guardarArchivo, abrir: abrirArchivo }
  })

  const alElegir = async (archivo: File | undefined) => {
    if (!archivo) return
    const nombre = archivo.name.toLowerCase()
    if (nombre.endsWith('.cad')) {
      // CADe_SIMU guarda en latin-1 (Windows).
      const texto = new TextDecoder('windows-1252').decode(await archivo.arrayBuffer())
      const titulo = archivo.name.replace(/\.cad$/i, '').replace(/[_-]+/g, ' ').trim()
      const r = importarCad(texto, titulo)
      if ('error' in r) return avisar(r.error)
      abrir(r.esquema)
      return avisar([`Pasado desde CADe_SIMU: ${archivo.name}. Los cables se volvieron a trazar; revisalos.`, ...r.avisos].join(' '))
    }
    if (!nombre.endsWith(EXTENSION)) return avisar(`Solo se abren archivos de Overá (${EXTENSION}) o de CADe_SIMU (.cad).`)
    const l = leerArchivo(await archivo.text())
    if ('error' in l) return avisar(l.error)
    abrir(l.esquema)
    avisar(`Abierto ${archivo.name}`)
  }

  const guardarAca = () => {
    cerrar()
    if (guardarEnNavegador(esquema)) avisar(`Guardado en Mis esquemas como "${esquema.titulo?.trim() || 'Esquema nuevo'}"`)
    else avisar('El navegador no deja guardar (¿modo privado o sin espacio?). Usá "Guardar archivo".')
  }

  const verGuardados = () => {
    cerrar()
    setGuardados(listarGuardados())
    dialogo.current?.showModal()
  }

  const copiarLink = async () => {
    cerrar()
    try {
      const link = await linkDe(esquema, location.href)
      await navigator.clipboard.writeText(link)
      avisar(link.length > 8000 ? 'Link copiado (es largo: algunas apps de mensajes lo pueden cortar; mejor mandá el archivo).' : 'Link copiado: pegalo donde quieras compartirlo.')
    } catch {
      avisar('No se pudo copiar el link. Probá con "Guardar archivo".')
    }
  }

  const exportarComo = async (f: Formato) => {
    cerrar()
    const svg = await lienzo()
    if (!svg) return
    try {
      const error = await exportar(svg, esquema, f)
      avisar(error ?? `Exportado ${nombreArchivo(esquema.titulo, '.' + f)}`)
    } catch {
      avisar('No se pudo exportar. Probá con otro formato.')
    }
  }

  return (
    <>
      <details className="menu" ref={menu}>
        <summary>Archivo ▾</summary>
        <div className="menu-lista" role="menu">
          <Item icono={FilePlus2} onClick={() => (cerrar(), nuevo())}>
            Nuevo
          </Item>
          <Item icono={FolderOpen} onClick={abrirArchivo} atajo="Ctrl O">
            Abrir… ({EXTENSION} o .cad)
          </Item>
          <Item icono={Download} onClick={guardarArchivo} atajo="Ctrl S">
            Guardar archivo ({EXTENSION})
          </Item>
          <hr />
          <Item icono={Save} onClick={guardarAca}>
            Guardar en Mis esquemas
          </Item>
          <Item icono={FolderTree} onClick={verGuardados}>
            Mis esquemas…
          </Item>
          <hr />
          <Item icono={Link2} onClick={copiarLink}>
            Copiar link para compartir
          </Item>
          <hr />
          <Item icono={FileText} onClick={() => exportarComo('pdf')}>
            Exportar PDF (para imprimir)
          </Item>
          <Item icono={ImageIcon} onClick={() => exportarComo('png')}>
            Exportar imagen PNG
          </Item>
          <Item icono={Shapes} onClick={() => exportarComo('svg')}>
            Exportar SVG (dibujo vectorial)
          </Item>
        </div>
      </details>
      <input
        ref={elegirArchivo}
        type="file"
        accept={`${EXTENSION},.cad`}
        hidden
        onChange={(e) => {
          void alElegir(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <dialog ref={dialogo} className="guardados" onClick={(e) => e.target === dialogo.current && dialogo.current?.close()}>
        <h2>Mis esquemas</h2>
        <p className="sub">Guardados en este navegador. Para pasarlos a otra compu o a un compañero, usá "Guardar archivo".</p>
        {guardados.length ? (
          <ul>
            {guardados.map((g) => (
              <li key={g.titulo}>
                <span>
                  <strong>{g.titulo}</strong>
                  <small className="sub">
                    {new Date(g.fecha).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })} · {g.esquema.componentes.length} componentes
                  </small>
                </span>
                <button
                  onClick={() => {
                    dialogo.current?.close()
                    abrir(structuredClone(g.esquema))
                    avisar(`Abierto "${g.titulo}"`)
                  }}
                >
                  Abrir
                </button>
                <button
                  onClick={() => {
                    if (!confirm(`¿Borrar "${g.titulo}" de Mis esquemas?`)) return
                    borrarGuardado(g.titulo)
                    setGuardados(listarGuardados())
                  }}
                  title="Borrar de Mis esquemas"
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Todavía no guardaste ninguno. Usá "Guardar en Mis esquemas" del menú Archivo.</p>
        )}
        <button onClick={() => dialogo.current?.close()}>Cerrar</button>
      </dialog>
    </>
  )
}
