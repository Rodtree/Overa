import { X } from 'lucide-react'
import { BotonIcono } from './ui'

/** Cartel de primeros pasos, la primera vez que se entra. */
export function Bienvenida({ onCerrar, onEjemplos }: { onCerrar: () => void; onEjemplos: () => void }) {
  return (
    <aside aria-label="Primeros pasos" className="anim-abajo w-[min(92vw,380px)] rounded-[6px] border bg-panel p-3 text-[12.5px] shadow-lg">
      <div className="mb-1 flex items-center justify-between">
        <strong className="titulo-panel">Primeros pasos</strong>
        <BotonIcono etiqueta="Cerrar" onClick={onCerrar}>
          <X className="h-4 w-4" />
        </BotonIcono>
      </div>
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-4">
        <li>Elegí un símbolo en la paleta (o arrastralo al lienzo).</li>
        <li>Tocá un borne y después otro para cablearlos; tocar el fondo deja un quiebre.</li>
        <li>
          Apretá <b>Simular</b> y accioná los pulsadores tocándolos en el dibujo.
        </li>
        <li>
          Con <b>Archivo</b> guardás, compartís un link, exportás o abrís un <code>.cad</code> de CADe_SIMU.
        </li>
      </ol>
      <button
        type="button"
        onClick={() => {
          onEjemplos()
          onCerrar()
        }}
        className="rr mt-2 text-acento underline-offset-2 hover:underline"
      >
        ¿Querés ver uno armado? Mirá los ejemplos →
      </button>
    </aside>
  )
}
