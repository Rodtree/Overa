// Exportar el dibujo del lienzo a SVG, PNG y PDF: fondo blanco y todo en negro (para imprimir o pegar en un informe).
import type { Esquema } from '../motor-pkg/motor.js'
import { descargar, nombreArchivo } from './archivo'

const MARGEN = 30

/** Propiedades de estilo que se copian a cada elemento, para que el SVG no dependa de la hoja de estilos. */
const PROPIEDADES = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'paint-order',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
] as const

/** Lo que solo sirve en pantalla: zonas de toque, grilla, selección, cable a medio hacer, animaciones. */
const SOLO_PANTALLA = '.toque, .brillo, .toque-borne, .seleccion, .provisorio, title, animateTransform, defs'

/**
 * Pasa un color calculado (`rgb()`, `rgba()` o `color(srgb …)`) a negro. Quedan igual: `none`, lo transparente
 * y el blanco (los bordes de color de fondo que despegan los textos de los cables).
 */
export function aNegro(valor: string): string {
  const v = valor.trim()
  if (!v || v === 'none' || v === 'transparent' || v.startsWith('url(')) return valor
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(v)
  const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(v)
  const m = rgb ?? srgb
  if (m) {
    const k = rgb ? 1 : 255
    const brillo = ((Number(m[1]) + Number(m[2]) + Number(m[3])) * k) / 3 / 255
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : Number(m[4])
    if (a === 0 || brillo > 0.94) return valor
  }
  return '#000000'
}

/** Corre `f` con el tema claro puesto, y después deja el tema como estaba. */
function conTemaClaro<T>(f: () => T): T {
  const html = document.documentElement
  const antes = html.dataset.tema
  html.dataset.tema = 'claro'
  try {
    return f()
  } finally {
    if (antes === undefined) delete html.dataset.tema
    else html.dataset.tema = antes
  }
}

export interface Dibujo {
  svg: string
  ancho: number
  alto: number
}

/** Arma un SVG independiente con el dibujo del lienzo, recortado a lo dibujado y con fondo blanco. */
export function svgDelLienzo(lienzo: SVGSVGElement): Dibujo | null {
  return conTemaClaro(() => {
    const contenido = lienzo.querySelector(':scope > g') as SVGGElement | null
    if (!contenido) return null
    // Contorno de lo dibujado (sin la grilla, que es el primer hijo).
    const hijos = [...contenido.children].slice(1) as SVGGraphicsElement[]
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const h of hijos) {
      if (h.matches(SOLO_PANTALLA)) continue
      const b = h.getBBox()
      if (!b.width && !b.height) continue
      x0 = Math.min(x0, b.x)
      y0 = Math.min(y0, b.y)
      x1 = Math.max(x1, b.x + b.width)
      y1 = Math.max(y1, b.y + b.height)
    }
    if (!isFinite(x0)) return null
    x0 -= MARGEN
    y0 -= MARGEN
    const ancho = Math.ceil(x1 - x0 + MARGEN)
    const alto = Math.ceil(y1 - y0 + MARGEN)

    // Copia con los estilos calculados puestos en cada elemento (recorren el original y la copia a la par).
    const copia = contenido.cloneNode(true) as SVGGElement
    const originales = [contenido, ...contenido.querySelectorAll('*')]
    const copias = [copia, ...copia.querySelectorAll('*')]
    const fuera: Element[] = []
    originales.forEach((o, i) => {
      const c = copias[i] as SVGElement
      if (o.matches(SOLO_PANTALLA)) return void fuera.push(c)
      const cs = getComputedStyle(o)
      if (cs.display === 'none' || cs.visibility === 'hidden') return void fuera.push(c)
      for (const p of PROPIEDADES) {
        const v = cs.getPropertyValue(p)
        if (v) c.style.setProperty(p, p === 'fill' || p === 'stroke' ? aNegro(v) : v)
      }
      c.removeAttribute('class')
    })
    fuera.forEach((e) => e.remove())
    copia.firstElementChild?.remove() // la grilla
    copia.setAttribute('transform', `translate(${-x0} ${-y0})`)

    const ns = 'http://www.w3.org/2000/svg'
    const raiz = document.createElementNS(ns, 'svg')
    raiz.setAttribute('xmlns', ns)
    raiz.setAttribute('width', String(ancho))
    raiz.setAttribute('height', String(alto))
    raiz.setAttribute('viewBox', `0 0 ${ancho} ${alto}`)
    const fondo = document.createElementNS(ns, 'rect')
    fondo.setAttribute('width', '100%')
    fondo.setAttribute('height', '100%')
    fondo.setAttribute('fill', '#ffffff')
    raiz.append(fondo, copia)
    return { svg: new XMLSerializer().serializeToString(raiz), ancho, alto }
  })
}

/** Dibuja el SVG en un canvas a `escala` y lo devuelve como PNG. */
async function aPng(d: Dibujo, escala: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([d.svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(d.ancho * escala)
    canvas.height = Math.round(d.alto * escala)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo armar la imagen.'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export type Formato = 'svg' | 'png' | 'pdf'

/** Descarga el dibujo en el formato pedido. Devuelve un mensaje de error si algo falla. */
export async function exportar(lienzo: SVGSVGElement, esquema: Esquema, formato: Formato): Promise<string | null> {
  const d = svgDelLienzo(lienzo)
  if (!d) return 'No hay nada dibujado para exportar.'
  const titulo = esquema.titulo?.trim() || 'Esquema nuevo'
  if (formato === 'svg') {
    descargar(nombreArchivo(titulo, '.svg'), new Blob([d.svg], { type: 'image/svg+xml' }))
    return null
  }
  if (formato === 'png') {
    // 3 veces el tamaño en pantalla: nítido al pegarlo en un informe.
    descargar(nombreArchivo(titulo, '.png'), await aPng(d, 3))
    return null
  }
  const png = await aPng(d, 4)
  descargar(nombreArchivo(titulo, '.pdf'), await armarPdf(png, d, titulo))
  return null
}

/** PDF A4 apaisado con el dibujo y un rótulo abajo a la derecha (título, fecha, hoja). */
async function armarPdf(png: Blob, d: Dibujo, titulo: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const vertical = d.alto > d.ancho * 1.15
  const pdf = new jsPDF({ orientation: vertical ? 'portrait' : 'landscape', unit: 'mm', format: 'a4' })
  const W = pdf.internal.pageSize.getWidth()
  const H = pdf.internal.pageSize.getHeight()
  const m = 10
  const altoRotulo = 16
  const anchoRotulo = 95

  // Marco de la hoja.
  pdf.setLineWidth(0.5)
  pdf.rect(m, m, W - 2 * m, H - 2 * m)

  // Dibujo, lo más grande posible sin pisar el rótulo.
  const libreW = W - 2 * m - 8
  const libreH = H - 2 * m - altoRotulo - 8
  const f = Math.min(libreW / d.ancho, libreH / d.alto)
  const w = d.ancho * f
  const h = d.alto * f
  const datos = new Uint8Array(await png.arrayBuffer())
  pdf.addImage(datos, 'PNG', m + 4 + (libreW - w) / 2, m + 4 + (libreH - h) / 2, w, h, undefined, 'FAST')

  // Rótulo.
  const rx = W - m - anchoRotulo
  const ry = H - m - altoRotulo
  pdf.setLineWidth(0.3)
  pdf.rect(rx, ry, anchoRotulo, altoRotulo)
  pdf.line(rx, ry + 9, rx + anchoRotulo, ry + 9)
  pdf.line(rx + 62, ry + 9, rx + 62, ry + altoRotulo)
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(11)
  pdf.text(pdf.splitTextToSize(titulo, anchoRotulo - 4)[0] as string, rx + 2, ry + 6.2)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8)
  pdf.text(`Fecha: ${new Date().toLocaleDateString('es-AR')}`, rx + 2, ry + 13.6)
  pdf.text('Hoja 1 de 1', rx + 64, ry + 13.6)
  pdf.setFontSize(7)
  pdf.setTextColor(120)
  pdf.text('Hecho con Overá · rodtree.github.io/Overa', m + 2, H - m - 2)
  return pdf.output('blob')
}
