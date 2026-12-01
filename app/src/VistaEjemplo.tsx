// Pestaña Ejemplos: el esquema dibujado y simulándose; los aparatos se accionan tocándolos, como en el editor.
import { useEffect, useRef, useState } from 'react'
import { Leyenda } from './editor/Leyenda'
import { Lienzo } from './editor/Lienzo'
import { vistaQueEncuadra, type Vista } from './editor/vista'
import type { Esquema } from './motor'
import { PanelSimulacion } from './PanelSimulacion'
import { useSimulacion } from './useSimulacion'

const nada = () => {}

export function VistaEjemplo({ esquema, ayuda }: { esquema: Esquema; ayuda: string }) {
  const sim = useSimulacion(esquema)
  const marco = useRef<HTMLDivElement>(null)
  const [vista, setVista] = useState<Vista>({ ox: 80, oy: 40, escala: 1 })

  // Al mostrarse, encuadrar el esquema entero en el marco.
  useEffect(() => {
    const r = marco.current?.getBoundingClientRect()
    // eslint-disable-next-line react-hooks/set-state-in-effect -- depende del tamaño real del marco
    if (r) setVista(vistaQueEncuadra(esquema, r.width, r.height))
  }, [esquema])

  return (
    <div className="editor simulando ejemplo">
      <div className="marco" ref={marco}>
        <Lienzo
          esquema={esquema}
          seleccion={null}
          vista={vista}
          editable={false}
          setVista={setVista}
          setSeleccion={nada}
          cambiar={nada}
          cableando={null}
          setCableando={nada}
          vivo={sim}
        />
      </div>
      <Leyenda estado={sim.estado} />
      <PanelSimulacion sim={sim} ayuda={ayuda} />
    </div>
  )
}
