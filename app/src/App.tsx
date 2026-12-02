import { useEffect, useState } from 'react'
import { esquemaDelLink } from './editor/archivo'
import { Editor, type Apertura } from './editor/Editor'
import arranqueDirecto from './ejemplos/arranque-directo.json'
import estrellaTriangulo from './ejemplos/estrella-triangulo.json'
import inversionDeGiro from './ejemplos/inversion-de-giro.json'
import type { Esquema } from './motor'
import { aplicarTema, temaDelSistema, temaGuardado, type Tema } from './tema'
import { VistaEjemplo } from './VistaEjemplo'

const EJEMPLOS: { id: string; esquema: Esquema; ayuda: string }[] = [
  {
    id: 'arranque-directo',
    esquema: arranqueDirecto as Esquema,
    ayuda:
      'Tocá los aparatos del dibujo para accionarlos. Mantené apretado S1: KM1 cierra y se retiene por 13-14. S0 detiene. Tocá F1 para dispararlo: abre 95-96 y enciende H2 por 97-98 (tocalo otra vez para rearmarlo).',
  },
  {
    id: 'inversion-de-giro',
    esquema: inversionDeGiro as Esquema,
    ayuda:
      'S1 hace girar M1 a la derecha (KM1) y S2 a la izquierda (KM2); para cambiar de sentido hay que parar con S0. Los enclavamientos impiden cerrar los dos a la vez. Tocá un solo fusible (F3, F4 o F5) para quemarlo: el motor queda en falta de fase y a los 4 s dispara el relé térmico F1.',
  },
  {
    id: 'estrella-triangulo',
    esquema: estrellaTriangulo as Esquema,
    ayuda:
      'Tocá S1: M1 arranca en estrella (KM1 + KM2). A los 4 s, KT1 pasa a triángulo (KM1 + KM3). El enclavamiento eléctrico y el mecánico impiden que KM2 y KM3 cierren juntos (si cerraran, sería un cortocircuito y dispararía Q1). Probá la cámara lenta para ver la transición.',
  },
]

function bienvenidaVista(): boolean {
  try {
    return localStorage.getItem('overa.bienvenida') === '1'
  } catch {
    return false
  }
}

type Pestana = 'editor' | 'ejemplos'

function pestanaInicial(): Pestana {
  try {
    return localStorage.getItem('overa.pestana') === 'ejemplos' ? 'ejemplos' : 'editor'
  } catch {
    return 'editor'
  }
}

export default function App() {
  const [pestana, setPestana] = useState<Pestana>(pestanaInicial)
  const [ejemplo, setEjemplo] = useState(EJEMPLOS[0])
  const [apertura, setApertura] = useState<Apertura>(null)
  const [tema, setTema] = useState<Tema>(() => temaGuardado() ?? temaDelSistema())
  const [bienvenida, setBienvenida] = useState(() => !bienvenidaVista())
  const cerrarBienvenida = () => {
    setBienvenida(false)
    try {
      localStorage.setItem('overa.bienvenida', '1')
    } catch {
      // Sin almacenamiento: vuelve a aparecer, no pasa nada.
    }
  }
  const cambiarTema = () => {
    const nuevo = tema === 'oscuro' ? 'claro' : 'oscuro'
    aplicarTema(nuevo)
    setTema(nuevo)
  }

  // Un link compartido (…/Overa/#e=…) abre ese esquema en el editor.
  useEffect(() => {
    void esquemaDelLink(location.hash).then((l) => {
      if (!l) return
      history.replaceState(null, '', location.pathname + location.search)
      if ('error' in l) return alert(l.error)
      setApertura({ esquema: l.esquema, n: 1 })
      setPestana('editor')
    })
  }, [])

  const elegir = (p: Pestana) => {
    setPestana(p)
    try {
      localStorage.setItem('overa.pestana', p)
    } catch {
      // Sin almacenamiento: no pasa nada.
    }
  }

  return (
    <main className={pestana === 'editor' ? 'ancho' : ''}>
      <header className="cabecera">
        <div>
          <h1>Overá</h1>
          <p className="sub">Simulador de circuitos de mando y potencia</p>
        </div>
        <button
          className="tema"
          role="switch"
          aria-checked={tema === 'oscuro'}
          aria-label="Modo oscuro"
          title={tema === 'oscuro' ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}
          onClick={cambiarTema}
        >
          {tema === 'oscuro' ? '☀' : '☾'}
        </button>
        <div className="pestanas" role="tablist">
          <button role="tab" aria-selected={pestana === 'editor'} className={pestana === 'editor' ? 'elegido' : ''} onClick={() => elegir('editor')}>
            Editor
          </button>
          <button role="tab" aria-selected={pestana === 'ejemplos'} className={pestana === 'ejemplos' ? 'elegido' : ''} onClick={() => elegir('ejemplos')}>
            Ejemplos
          </button>
        </div>
      </header>

      {bienvenida && (
        <aside className="bienvenida" aria-label="Primeros pasos">
          <strong>Primeros pasos</strong>
          <ol>
            <li>Elegí un símbolo en la paleta y tocá el lienzo para colocarlo.</li>
            <li>Tocá un borne y después otro para cablearlos (tocar el fondo deja un quiebre).</li>
            <li>Apretá <b>Simular</b> y accioná los pulsadores tocándolos en el dibujo.</li>
            <li>
              ¿Querés ver uno armado? En <b>Ejemplos</b> hay tres, y con <b>Archivo</b> podés guardar, compartir un link,
              exportar a PDF o abrir un <code>.cad</code> de CADe_SIMU.
            </li>
          </ol>
          <button onClick={cerrarBienvenida}>Entendido</button>
        </aside>
      )}

      {/* El editor queda montado (oculto) al ir a Ejemplos, así no se pierde el deshacer. */}
      <div hidden={pestana !== 'editor'}>
        <Editor activo={pestana === 'editor'} abrir={apertura} />
      </div>

      {pestana === 'ejemplos' && (
        <>
          <div className="fila barra">
            <select value={ejemplo.id} onChange={(e) => setEjemplo(EJEMPLOS.find((x) => x.id === e.target.value)!)}>
              {EJEMPLOS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.esquema.titulo}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                setApertura((a) => ({ esquema: ejemplo.esquema, n: (a?.n ?? 0) + 1 }))
                elegir('editor')
              }}
              title="Abre este ejemplo en el editor para modificarlo. Lo que tenías dibujado vuelve con deshacer."
            >
              Abrir en el editor
            </button>
          </div>
          <VistaEjemplo key={ejemplo.id} esquema={ejemplo.esquema} ayuda={ejemplo.ayuda} />
        </>
      )}
    </main>
  )
}
