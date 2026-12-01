// Guardar y abrir esquemas: archivo .ovc, link para compartir y lista "Mis esquemas" del navegador.
import type { Esquema } from '../motor-pkg/motor.js'
import { leerEsquema } from './estado'

/** Terminación de los archivos de Overá ("Overá circuito"). Por dentro es el esquema en JSON. */
export const EXTENSION = '.ovc'

/** Versión del formato que entiende esta app (la misma que valida el motor). */
export const VERSION_FORMATO = 1

/** Nombre de archivo a partir del título: sin tildes ni símbolos raros, con la terminación .ovc. */
export function nombreArchivo(titulo: string | undefined, extension = EXTENSION): string {
  const base = (titulo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 _-]+/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60)
  return (base || 'esquema') + extension
}

/** Texto del archivo .ovc. */
export function aTexto(esquema: Esquema): string {
  return JSON.stringify(esquema, null, 2) + '\n'
}

export type Lectura = { esquema: Esquema } | { error: string }

/** Lee el texto de un archivo .ovc (o de un link). Explica en castellano por qué no se puede abrir. */
export function leerArchivo(texto: string): Lectura {
  let crudo: unknown
  try {
    crudo = JSON.parse(texto)
  } catch {
    return { error: 'El archivo no es un esquema de Overá (está dañado o es de otro programa).' }
  }
  const version = (crudo as { version?: unknown })?.version
  if (typeof version === 'number' && version > VERSION_FORMATO)
    return { error: `El esquema se hizo con una versión más nueva de Overá (formato ${version}). Recargá la página para actualizarla.` }
  const esquema = leerEsquema(texto)
  if (!esquema) return { error: 'El archivo no es un esquema de Overá: le faltan los componentes o los cables.' }
  return { esquema: { ...esquema, version: VERSION_FORMATO } }
}

// ---- Link para compartir: el esquema comprimido va en el link, después de "#e=". ----

const PREFIJO_LINK = '#e='

function aBase64Url(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function deBase64Url(texto: string): Uint8Array {
  const b = atob(texto.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

async function transformar(bytes: Uint8Array, flujo: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const salida = new Blob([bytes as BlobPart]).stream().pipeThrough(flujo)
  return new Uint8Array(await new Response(salida).arrayBuffer())
}

/** Link que abre este esquema en Overá. No necesita servidor: todo el esquema viaja en el link. */
export async function linkDe(esquema: Esquema, base: string): Promise<string> {
  const comprimido = await transformar(new TextEncoder().encode(JSON.stringify(esquema)), new CompressionStream('deflate-raw'))
  return base.replace(/#.*$/, '') + PREFIJO_LINK + aBase64Url(comprimido)
}

/** Esquema que trae un link (`location.hash`), o null si no trae ninguno. */
export async function esquemaDelLink(hash: string): Promise<Lectura | null> {
  if (!hash.startsWith(PREFIJO_LINK)) return null
  try {
    const bytes = await transformar(deBase64Url(hash.slice(PREFIJO_LINK.length)), new DecompressionStream('deflate-raw'))
    return leerArchivo(new TextDecoder().decode(bytes))
  } catch {
    return { error: 'El link está incompleto o dañado: pedile a quien te lo pasó que lo vuelva a copiar.' }
  }
}

// ---- Mis esquemas: guardados en este navegador. ----

const CLAVE_GUARDADOS = 'overa.esquemas'

export interface Guardado {
  titulo: string
  /** Fecha de guardado, en milisegundos. */
  fecha: number
  esquema: Esquema
}

export function listarGuardados(): Guardado[] {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_GUARDADOS) ?? '[]') as Guardado[]
    return Array.isArray(lista) ? lista.filter((g) => g && typeof g.titulo === 'string' && g.esquema) : []
  } catch {
    return []
  }
}

function escribirGuardados(lista: Guardado[]): boolean {
  try {
    localStorage.setItem(CLAVE_GUARDADOS, JSON.stringify(lista))
    return true
  } catch {
    return false
  }
}

/** Guarda (o reemplaza, si ya hay uno con el mismo título). Devuelve false si el navegador no deja guardar. */
export function guardarEnNavegador(esquema: Esquema, fecha = Date.now()): boolean {
  const titulo = esquema.titulo?.trim() || 'Esquema nuevo'
  const lista = listarGuardados().filter((g) => g.titulo !== titulo)
  return escribirGuardados([{ titulo, fecha, esquema }, ...lista])
}

export function borrarGuardado(titulo: string): boolean {
  return escribirGuardados(listarGuardados().filter((g) => g.titulo !== titulo))
}

/** Descarga un archivo con ese contenido. */
export function descargar(nombre: string, contenido: Blob) {
  const url = URL.createObjectURL(contenido)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
