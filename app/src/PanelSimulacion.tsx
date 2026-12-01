import { useEffect, useState } from 'react'
import type { Sim } from './useSimulacion'

const VELOCIDADES = [
  { valor: 1, rotulo: 'Normal' },
  { valor: 0.1, rotulo: 'Lenta ×0,1' },
  { valor: 0.01, rotulo: 'Muy lenta ×0,01' },
  { valor: 0, rotulo: 'Pausa' },
]

/**
 * Barra de la simulación: reloj, velocidad, reiniciar, y los avisos y fallas del motor. Los aparatos se accionan
 * tocándolos en el lienzo.
 */
export function PanelSimulacion({ sim, ayuda }: { sim: Sim; ayuda?: string }) {
  const { carga, estado, velocidad, setVelocidad, pasoAPaso, reiniciar, aviso } = sim

  if (carga.fase === 'cargando') return <p>Cargando motor…</p>
  if (carga.fase === 'error')
    return (
      <p className="error" data-testid="error">
        No se pudo cargar el motor: {carga.mensaje}
      </p>
    )
  if (carga.fase === 'esquema')
    return (
      <section className="errores-esquema">
        <h2>El esquema tiene errores</h2>
        {carga.errores.map((m) => (
          <p key={m} className="error">
            {m}
          </p>
        ))}
      </section>
    )
  if (!estado) return null

  return (
    <section data-testid="resultado">
      <div className="fila barra">
        <Reloj reloj={sim.reloj} />
        {VELOCIDADES.map((v) => (
          <button key={v.valor} className={velocidad === v.valor ? 'elegido' : ''} onClick={() => setVelocidad(v.valor)}>
            {v.rotulo}
          </button>
        ))}
        {velocidad === 0 && <button onClick={pasoAPaso}>Siguiente cambio ▸</button>}
        <button onClick={reiniciar}>Reiniciar</button>
      </div>

      {ayuda && <p className="sub ayuda">{ayuda}</p>}

      {estado.mensajesFallas.map((m) => (
        <p key={m} className="error">
          {m}
        </p>
      ))}
      {estado.mensajesAdvertencias.map((m) => (
        <p key={m} className="advertencia">
          {m}
        </p>
      ))}
      {aviso && <p className="error">{aviso}</p>}
      <p className="sub pie">Motor v{carga.version}</p>
    </section>
  )
}

/** El reloj se refresca solo, 10 veces por segundo, sin redibujar el lienzo. */
function Reloj({ reloj }: { reloj: { readonly current: number } }) {
  const [t, setT] = useState(reloj.current)
  useEffect(() => {
    const id = setInterval(() => setT(reloj.current), 100)
    return () => clearInterval(id)
  }, [reloj])
  return <span className="reloj">t = {(t / 1000).toFixed(1)} s</span>
}
