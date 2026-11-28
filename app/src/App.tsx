import { useEffect, useState } from 'react'
import ejemplo from './ejemplos/arranque-directo.json'
import { cargarMotor, type Esquema, type Resumen } from './motor'
import { describirResumen } from './resumen'

type Estado =
  | { fase: 'cargando' }
  | { fase: 'listo'; version: string; resumen: Resumen }
  | { fase: 'error'; mensaje: string }

export default function App() {
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' })

  useEffect(() => {
    cargarMotor()
      .then((motor) =>
        setEstado({
          fase: 'listo',
          version: motor.version,
          resumen: motor.revisar(ejemplo as Esquema),
        }),
      )
      .catch((e: unknown) => setEstado({ fase: 'error', mensaje: String(e) }))
  }, [])

  return (
    <main>
      <h1>Simulador eléctrico</h1>
      <p className="sub">Bloque 0 · prueba de conexión entre la interfaz y el motor</p>

      {estado.fase === 'cargando' && <p>Cargando motor…</p>}

      {estado.fase === 'error' && (
        <p className="error" data-testid="error">
          No se pudo cargar el motor: {estado.mensaje}
        </p>
      )}

      {estado.fase === 'listo' && (
        <section data-testid="resultado">
          <p>
            Motor en Rust v{estado.version} <span className="ok">funcionando</span>
          </p>
          <p>
            <strong>{ejemplo.titulo}</strong>
            <br />
            {describirResumen(estado.resumen)}
          </p>
          {estado.resumen.mensajes.length > 0 && (
            <ul>
              {estado.resumen.mensajes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  )
}
