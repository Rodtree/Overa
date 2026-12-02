import { Kbd } from './ui'

const PASOS = [
  ['Agregar', 'Tocá un componente de la paleta, o arrastralo al lugar que quieras del lienzo.'],
  ['Cablear', 'Tocá un borne y después otro. En el medio podés tocar el fondo para hacer quiebres, o terminar sobre otro cable para unirlo. Dos cables que se cruzan no se conectan.'],
  ['Elegir varios', 'Arrastrá el fondo para hacer un rectángulo, o Shift + clic de a uno.'],
  ['Moverte', 'Arrastrá con la rueda o el botón derecho; en el celular, con un dedo. La rueda hace zoom.'],
  ['Simular', 'Apretá Simular y tocá los aparatos del dibujo para accionarlos.'],
] as const

const ATAJOS: [string[], string][] = [
  [['R'], 'Rota lo elegido'],
  [['Supr'], 'Borra'],
  [['Esc'], 'Cancela o suelta la selección'],
  [['Ctrl', 'Z'], 'Deshace'],
  [['Ctrl', 'Y'], 'Rehace'],
  [['Ctrl', 'A'], 'Elige todo'],
  [['Ctrl', 'C'], 'Copia'],
  [['Ctrl', 'V'], 'Pega'],
  [['Ctrl', 'D'], 'Duplica'],
  [['Ctrl', 'S'], 'Guarda un archivo .ovc'],
  [['Ctrl', 'O'], 'Abre un archivo'],
  [['←', '↑', '→', '↓'], 'Mueven lo elegido (con Shift, más)'],
  [['A'], 'Abre o cierra la paleta'],
  [['P'], 'Abre o cierra las propiedades'],
  [['S'], 'Abre o cierra los avisos'],
  [['Tab'], 'Modo enfoque: oculta todos los paneles'],
]

export function Ayuda() {
  return (
    <div className="flex flex-col gap-4 text-[12.5px]">
      <section>
        <h3 className="titulo-panel mb-2">Cómo se usa</h3>
        <dl className="m-0 flex flex-col gap-2">
          {PASOS.map(([t, d]) => (
            <div key={t}>
              <dt className="font-semibold">{t}</dt>
              <dd className="m-0 text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3 className="titulo-panel mb-2">Atajos</h3>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {ATAJOS.map(([teclas, d]) => (
            <li key={d} className="grid grid-cols-[104px_minmax(0,1fr)] items-start gap-2">
              <span className="flex flex-wrap items-center gap-0.5">
                {teclas.map((t, i) => (
                  <span key={t} className="flex items-center gap-0.5">
                    {i > 0 && teclas.length === 2 && <span className="text-muted-foreground">+</span>}
                    <Kbd>{t}</Kbd>
                  </span>
                ))}
              </span>
              <span className="text-muted-foreground">{d}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
