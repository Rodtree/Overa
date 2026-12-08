# Overá — instrucciones para agentes

Este archivo lo leen los agentes de programación (Claude Code, ChatGPT y otros). `CLAUDE.md`
solo lo importa. Mantené acá el progreso y el paso actual: es lo que permite que cualquier agente
retome donde quedó el anterior.

## Qué es

Simulador web de circuitos de mando y potencia (tipo CADe_SIMU), norma IRAM 2010 / IEC 60617.
El dueño es Rodrigo, estudiante de la Tecnicatura Superior en Automatización y Robótica.
Plan completo: [`docs/PLAN.md`](docs/PLAN.md). Página publicada: https://rodtree.github.io/Overa/

- `motor/` — motor de simulación en Rust, compilado a WebAssembly. Toda la lógica eléctrica vive acá.
- `app/` — interfaz en React + TypeScript (Vite). Solo dibuja y manda acciones; no decide nada eléctrico.
- `app/src/ejemplos/` — esquemas JSON de ejemplo. Los usan la app **y** las pruebas del motor.
- `.github/workflows/compilar-y-publicar.yml` — prueba, compila y publica en cada push a `main`.

## Reglas de trabajo

- **Un bloque por vez.** Rodrigo confirma cada bloque probándolo en la página publicada antes de
  empezar el siguiente. No adelantes bloques.
- **Los agentes externos (ChatGPT/Codex desde nov 2026; antes OpenCode) trabajan en una rama
  `gpt/<tarea>`** (las ramas viejas de OpenCode son `opencode/*`), nunca en `main`, y la **suben a GitHub** (`git push -u origin
  <rama>`) para que Claude la revise. Claude la revisa, corrige lo que haga falta y la une a `main`. Verificá cada dato contra el
  código antes de escribirlo: no inventes funciones ni comportamientos.
- **Claude sube a `main`.** GitHub Actions corre formato, clippy y pruebas, compila a WebAssembly y
  publica. Si el workflow falla, no se publica: mirá el paso en rojo.
- **Commits chicos y frecuentes**, y actualizá **Progreso** abajo en cada paso: la sesión puede
  cortarse por falta de tokens a mitad de un bloque.
- **Al retomar después de un corte:** leé Progreso, decile a Rodrigo dónde quedó y preguntale si
  seguir (salvo que ya haya dicho "proseguí").
- **Idioma:** código, comentarios, mensajes de error, commits y respuestas en castellano rioplatense.
  Los mensajes que ve el usuario (fallas, advertencias) se escriben en el motor, en castellano claro.
- **Pruebas primero en el motor.** Todo comportamiento eléctrico nuevo lleva su prueba en
  `motor/tests/`. Si cambia un ejemplo de `app/src/ejemplos/`, corré las pruebas: lo usan.
- **Contrato motor ↔ interfaz:** los tipos de TypeScript se generan desde Rust con tsify. Si cambia un
  tipo público del motor (`motor/src/simulacion.rs`, `esquema.rs`), adaptá la interfaz.
- **Bornes según IEC 60947:** auxiliares x1-x2 NC y x3-x4 NA; temporizados x5-x6 NC y x7-x8 NA;
  polos 1-2, 3-4, 5-6; relé térmico 95-96 NC y 97-98 NA. Ver `motor/src/bornes.rs`.

## Rutina de cierre de cada bloque

Cuando Rodrigo confirma un bloque, el agente externo hace tres tareas, cada una en su rama `gpt/<tarea>`:
1. **Pruebas extra** del bloque (motor o `app/src/editor/*.test.ts`).
2. **Preguntas frecuentes** del README actualizadas con lo nuevo.
3. **Cacería de errores de solo lectura:** un informe con pasos para reproducir; no toca código.

Todo agente pega la salida completa de `cargo test` / `npm test` en su respuesta. Sin esa salida, la tarea no
se da por hecha. Claude revisa cada rama antes de unirla.

## Comandos

```bash
cargo fmt --check                        # formato del motor
cargo clippy --all-targets -- -D warnings
cargo test                               # todas las pruebas del motor

cd app
npm ci                                   # primera vez en un clon nuevo
npm run lint
npm test
npm run build                            # necesita app/src/motor-pkg (lo genera wasm-pack)
```

Compilar el motor a WebAssembly (lo hace GitHub; localmente necesita el target `wasm32-unknown-unknown`):

```bash
wasm-pack build motor --release --target web --out-dir ../app/src/motor-pkg --out-name motor
```

Si el entorno no puede descargar el target de WebAssembly (pasa en la nube de Claude), probá el motor
con `cargo test` y la app con un `app/src/motor-pkg/` de reemplazo escrito a mano (`motor.js` +
`motor.d.ts` con los mismos tipos). Borralo antes de hacer commit: está en `.gitignore`, pero no lo
dejes por las dudas.

## Progreso

| Bloque | Estado |
| --- | --- |
| 0. Esqueleto | Hecho y confirmado por Rodrigo |
| 1. Motor: red y mando | Hecho y confirmado por Rodrigo |
| 2. Motor: tiempo | Hecho y confirmado por Rodrigo |
| 3. Motor: potencia y fallas | Hecho y confirmado por Rodrigo |
| 4. Lienzo | Hecho y confirmado por Rodrigo |
| 5. Símbolos y propiedades | Hecho y confirmado por Rodrigo |
| 6. Simulación visual | Hecho y confirmado por Rodrigo |
| 7. Guardar y exportar | Hecho y confirmado por Rodrigo |
| 8. Publicación | Hecho; Rodrigo lo da por cerrado (2 dic 2026). La prueba con un TP completo espera a los componentes de la etapa 2 |
| Etapa 2. Componentes | En curso. Bloque 9 (sensores, polos, diferencial, conmutadores y contactos genéricos por nombre): hecho y confirmado por Rodrigo (5 dic 2026). Rutina de cierre del 9 pendiente de enviar a Codex. Bloque 10 (temporizadores, bloques funcionales, contador y tiempos en ms): hecho y confirmado por Rodrigo (6 dic 2026); los sensores con variables y consigna (6 dic) todavía esperan su prueba. Rutina de cierre del 10 pendiente de enviar a Codex. Siguen 11 (potencia extra), 12 (realismo, opcional) y 13 (prueba con TP reales). Plan y decisiones abiertas en `docs/PLAN.md`. Etapas propuestas por Rodrigo (6 dic 2026, sin empezar): pantalla de inicio (la planifica ChatGPT) y organización del proyecto (README de vitrina, mapa del repo, hoja de ruta; ver `docs/PLAN.md`) |

### Paso actual

**Bloque 10 (5 dic 2026), confirmado por Rodrigo el 6 dic («bien»); lo de sensores con variables sigue sin probar:** Rodrigo pidió: a la conexión, a la desconexión, conexión-desconexión, a impulso, pulso a la conexión, pulso a la desconexión, intermitente, estrella-triángulo y contador. Interpretaciones tomadas (a confirmar con él): **pulso a la conexión** = al energizar el contacto cierra `retardoMs` y abre aunque siga energizado (`TemporizadorPulsoConexion`); **pulso a la desconexión** = al desenergizar cierra `retardoMs` y abre, sin pulso si nunca se energizó (`TemporizadorPulsoDesconexion`); **a impulso** = relé de impulsos/telerruptor, cada pulso de la bobina alterna sus contactos (`ReleImpulso`, contactos 13-14/11-12); **conexión-desconexión** (`retardoMs` al conectar, `retardo2Ms` al desconectar); **intermitente** (cerrado `retardoMs`, abierto `retardo2Ms`, empieza cerrado, solo con tensión); **estrella-triángulo**: NC 55-56 (estrella) abre a `retardoMs` y NA 67-68 (triángulo) cierra `muertoMs` después (100 ms por defecto; se resuelve con un aparato gemelo oculto, `gemelo` en `simulacion.rs`); **contador** (`Contador`: A1-A2 cuenta cada energización, R1-R2 lo pone en cero, contactos 13-14/11-12 al llegar a `cuenta`, 10 por defecto; `EstadoDispositivo.cuenta`). Todos los temporizadores nuevos usan contactos temporizados (55-56 NC, 67-68 NA) y se les agregan con los contactos genéricos de la misma designación. `programar` ahora adelanta un cambio ya agendado si debe llegar antes. Pruebas: `motor/tests/temporizadores.rs` (9) y `contador.rs` (4); interfaz: bobinas `tcd/tpc/tpd/tint/tyd_bobina`, `contador_bobina`, `rele_impulsos_bobina` en `simbolos.ts`, campos de tiempo por tipo en `Propiedades.tsx` (`etiquetasTiempo`) y campo «Cuenta». Falta probarlo en la página; símbolos con letra al costado (T/T, Pc, Pd, ↻, Y-Δ, I, CTR), aproximaciones propias. **Variables globales y sensores con consigna (6 dic 2026):** Rodrigo pidió que los sensores no sean solo un contacto que se toca. Motor: `VARIABLES` en `simulacion.rs` (temperatura °C, presión y vacío bar, nivel y luz %, distancia mm; valores iniciales 20, 0, 0, 0, 0, 100), `Accion::FijarVariable { variable, valor }`, `EstadoSimulacion.variables`. Un `Sensor` con `parametros.variable` + `consigna` (+ `histeresis`, `sentido` `sube`/`baja`) se acciona solo (`Simulador::medir`, con histéresis) y rechaza `Alternar` (`ErrorAccion::ComandadoPorVariable`); sin consigna sigue siendo manual y los esquemas viejos no cambian. Pruebas: `motor/tests/variables.rs` (11). Interfaz: `editor/variables.ts` (rangos, unidades, sugerencia por sensor, `sensorMedido`), campos «Se acciona / Consigna / Histéresis» en Propiedades (`AjusteSensor`), pestaña **Sensores** en la barra de simulación (`PanelVariables`: deslizador + número; el botón con el ícono de deslizadores), tocar un sensor medido no lo acciona. Las variables vuelven a su valor inicial al reiniciar la simulación. No hay proceso (un calefactor que sube la temperatura solo): eso queda para el bloque 12. Falta probarlo en la página. **Contador de tiempo y milisegundos (5 dic 2026):** Rodrigo pidió ver en qué segundo está cada temporizador y que los campos acepten ms. `EstadoDispositivo.totalMs` y `transcurridoMs` (motor, `Simulador::tramo`; el tramo es el que corre: en intermitente y conexión-desconexión cambia según el sentido; sin cambio agendado vale 0 o el total si ya cumplió). `Tiempos` en `Dibujo.tsx` muestra «1,25 s / 5 s» y, corriendo, «faltan 3,75 s», bajo los bloques y las bobinas temporizadas. `useSimulacion` avanza cada 100 ms (en vez de 250) mientras algún temporizador cuenta, y redibuja por `transcurridoMs`. Campos de tiempo en `Propiedades.tsx` con `editor/tiempo.ts` (`leerTiempo`/`formatoTiempo`): «1,5» son segundos, «250 ms» milisegundos, hasta 3600 s. Pruebas: 3 más en `motor/tests/temporizadores.rs` (19) y `tiempo.test.ts`. Falta probarlo en la página. **Bloques funcionales (5 dic 2026):** Rodrigo aclaró que los temporizadores que quería eran como los de CADe_SIMU: caja con el gráfico de tiempos adentro, entrada a la izquierda y salida a la derecha, sin bobina. Se sumaron (las bobinas con contactos se conservan): `bloque_ton/tof/tonof/tpc/tpd/tint/imp` (bornes **E** y **S**) y `bloque_contador` (E cuenta, **R** reset, S salida), en `simbolos.ts` y `Bloque` en `Dibujo.tsx` (trazos en `TRAZOS_BLOQUE`, dibujados por nosotros, no copiados). En el motor, el bloque se energiza con tensión en E y su salida S **da la tensión que traía E** mientras está activo (`memoria_pot`, `entradas/resets/salidas` en `Simulador`; así la desconexión y el pulso a la desconexión siguen dando salida sin entrada); el estrella-triángulo queda solo con bobina. Pruebas: 7 más en `motor/tests/temporizadores.rs` (16 en total).

**Bloque 9 (4 dic 2026), confirmado por Rodrigo el 5 dic («anda perfecto»):** tipo `Sensor` del motor (contacto seco que queda accionado hasta alternarlo, como el selector; bornes 13-14 NA o 11-12 NC; `motor/tests/sensores.rs`, 6 pruebas). En la interfaz, categoría **Sensores** con 12 símbolos (`SENSORES` en `editor/simbolos.ts`, `Sensor` en `Dibujo.tsx`): final de carrera (S), presostato, vacuostato y detectores inductivo, capacitivo y magnético (B), cada uno NA y NC. Se accionan tocándolos (`accionAlTocar`: alternar). Decisiones de Rodrigo: quedan accionados, designación por tipo, detector = solo contacto seco. Los símbolos son aproximaciones (rodillo, círculo con «p» o «-p», rombo con L/C/M): falta compararlos con la hoja de símbolos del profesor. **Segunda parte del bloque 9 (4 dic 2026):** polos de 1, 2 y 4 (el cuarto es el neutro, bornes 7-8; `POLOS` en `bornes.rs`) para termomagnética, fusible y contactor (`termomagnetica_1p/2p/4p`, `fusible_2p/4p`, `contactor_polos_1p/2p/4p` en `simbolos.ts`; el guardamotor y el térmico siguen en 3). Tipo `InterruptorDiferencial` (2 y 4 polos; se comporta como la termomagnética pero no corta cortocircuitos; el botón «T» del dibujo, `data-parte="prueba"`, manda `Disparar` y simula una fuga). Tipo `Conmutador`: un contacto NA por posición (13-14 en I, 23-24 en II, 33-34 en III, mismo nombre); con contactos hasta el 2 es I-0-II (empieza en 0, da la vuelta por el centro) y con 3 es I-II-III (empieza en I); `EstadoDispositivo.posicion`; los contactos se dibujan cerrados según `numero` (primer dígito del borne). Tipo `ConmutadorCruce` (bornes 1-4: en reposo 1-3 y 2-4, accionado 1-4 y 2-3). Pruebas: `motor/tests/conmutadores.rs` (8) y `estado.test.ts`/`vivo.test.ts`. **Tercera parte (4 dic 2026):** tipo `InterruptorDiferencialTermomagnetico` (`dtm_2p`, `dtm_4p`, forma `polos_dtm`: termomagnética más diferencial; dispara por sobrecorriente, por cortocircuito y con el botón «T», que se dibuja a la derecha de los polos), sensores `termostato` y `barrera` (receptor NA/NC, mismo tipo `Sensor`) y `barrera_emisor` (carga de dos bornes, tipo `luz_piloto`). Rodrigo mandó un PDF con recortes de los íconos de CADe_SIMU como «libres»; son capturas de su programa (licencia: no copiar sin autorización), así que no se calcaron: los símbolos se dibujan con convenciones IEC propias. **Cuarta parte (4 dic 2026): contactos genéricos enlazados por nombre** (idea de Rodrigo, para no tener una lista gigante de NA y NC). Tipo `Contacto` del motor: no es un aparato, se une por designación al aparato dueño (contactor, relé, sensor, temporizador, térmico, guardamotor…) y actúa según él; sin dueño avisa («contacto sin aparato», `Advertencia::ContactoSinAparato`) y queda sin accionar (NA abierto, NC cerrado). Se resuelve en `Simulador::nuevo` (primero se crean los aparatos, después se enlazan los contactos, así no importa el orden); `motor/tests/contactos.rs` (9 pruebas). En la interfaz, categoría **Contactos**: `contacto_na_1p…4p` y `contacto_nc_1p…4p` (forma `contactos_na/nc`, un par de bornes por polo: 13-14, 23-24… / 11-12, 21-22…). Toman la designación del último aparato que puede tener contactos (`SIN_CONTACTOS` en `estado.ts`) y la numeración la decide el dueño (`estiloDeAparato`: temporizador 55-56 / 67-68, relé térmico 95-96 / 97-98, el resto 13-14 / 11-12). Los sensores se cablean como un solo aparato: caja con la letra (P, V, T, FC, L, C, M, R) y el contacto adentro, bornes arriba y abajo (`sensor_<clase>_na`, uno por sensor en la paleta; el NC se elige en Propiedades con `cambiarContactoSensor`, que cambia símbolo y bornes y los cables siguen). Si hacen falta más contactos del mismo sensor, se agregan contactos genéricos con su nombre. Los cuerpos sin bornes de la versión anterior (`sensor_<clase>`, forma `cuerpo_*`) quedan ocultos y se siguen abriendo. Los símbolos sueltos viejos (`sensor_*_na/nc`, `contactor_na`, `termico_na`, `temporizado_na`, etc.) siguen existiendo con `oculto: true`: no están en la paleta pero los esquemas viejos, los ejemplos y el importador de `.cad` siguen funcionando igual. Probado por Rodrigo en la página; los polos de potencia (contactor, térmico, termomagnética…) siguen siendo símbolos propios de cada aparato. Límites conocidos: un conmutador nuevo se enlaza a la designación del último (hay que renombrarlo), no hay «interruptor» manual de 1 a 4 polos, fusible seccionable ni limitador de sobretensiones, y se sigue sin importar de `.cad` los códigos de sensores, diferencial y conmutadores (`cadesimu.ts`). Rodrigo aclaró que su cursada también usa PLC, programado en Machine Expert: el PLC va en la etapa 3 y hay que planificarlo con esa herramienta.


**Estado (2 dic 2026): Rodrigo dio por buena la interfaz nueva en compu y celular y por cerrado el bloque 8 (con la etapa 1 puede armar los distintos tipos de arranque; para TP completos necesita los componentes de la etapa 2). Rutina de cierre enviada a Codex. Próximo: etapa 2, de a un grupo de componentes por vez, con Rodrigo eligiendo el orden.**

**Interfaz nueva (diseño de Lovable, en pasos; Rodrigo confirma cada uno).** Referencia: el zip de Lovable (TanStack + shadcn, solo maqueta)
no está en el repo; se porta a mano. Paso 1 hecho: estructura de paneles. Paso 2 hecho: rieles fijos (izquierdo: Todo + una categoría por ícono; derecho:
Propiedades y Ayuda), propiedades rediseñadas, `shell/Ayuda.tsx`. Paso 3 hecho: paneles flotantes sobre el lienzo (no lo empujan: la grilla no se mueve; entran deslizándose, `PanelLateral` va dentro del contenedor del lienzo), rieles de 56 px siempre en su lugar, esquinas redondeadas, íconos y miniaturas más grandes, menú Archivo con íconos y atajos (cierra al tocar afuera), buscador en la paleta, título del esquema en una fila propia en el celular. Dibujo del esquema en índigo (claro #4a3fb8, oscuro #a99cff); todo lo exportado (SVG, PNG, PDF) sale en negro sobre blanco (`aNegro` en `editor/exportar.ts`, con pruebas). Hecho: color de dibujo por componente (`parametros.colorDibujo`, `#rrggbb`, el motor lo ignora; `editor/colores.ts`, `cambiarColorDibujo` en `estado.ts`, panel **Color** en el riel derecho (`editor/PanelColor.tsx`: cuadro de saturación/brillo, barra de matiz, hex, RGB, muestras; se aplica a los elegidos o a todos; se confirma al soltar; lo exportado sigue en negro; también en el celular). Celular hecho: paneles como hojas que suben desde abajo con asa (arrastrar: agrandar, achicar o cerrar; toque: alternar; `HojaMovil` en `shell/PanelLateral.tsx`), menú «⋯» (ejemplos/editor, color, tema y ayuda; reemplaza a las pestañas y al botón de color en el celular), título dentro de la cabecera, barra flotante más corta (propiedades, rotar y borrar solo con algo elegido). Toque con el dedo (`Lienzo.tsx`): un borne no cablea al apoyar sino al levantar sin haberse movido (`apoyarBorne`; arrastrar desde un borne mueve el componente), umbral de 10 px antes de contar como arrastre (`umbral`), y en el celular el cartel de cableado es una píldora con botón grande «Cancelar». Avisos de la simulación señalan el dibujo: tocar uno elige los aparatos/cables que lo originan (`shell/avisos.ts`, `resaltar` en `Editor`; pruebas en `avisos.test.ts`; con el motor de reemplazo no se puede ver de punta a punta, falta probarlo en la página). Pendiente: limpiar CSS viejo.
- Tailwind v4 **sin preflight** (`app/src/shell/shell.css`): capas `theme, legacy, base, components, utilities`. Todo `index.css`
  está dentro de `@layer legacy { … }` (lo viejo pierde contra las utilidades). Tokens de color en `shell.css` (acento índigo/violeta,
  superficies, `--background`…); `--fondo/--texto/--suave` viejos ahora siguen a la paleta nueva. Tema por `data-tema` (siempre puesto
  en `main.tsx`); variante `dark:` = `[data-tema='oscuro'] *`. Los botones nuevos llevan la clase `rr` (reinicio solo para ellos).
- `app/src/shell/`: `layout.ts` (`usePanel`, `useLayout`), `LayoutProvider.tsx` (modo enfoque Tab, atajos A/P/S), `PanelLateral.tsx`
  (`Riel`: tira fija de 40 px con un ícono por vista; `PanelLateral`: solo el panel abierto, borde redimensionable; en celular sin rieles y el panel se superpone), `BarraSuperior`, `BarraFlotante`
  (deshacer/rehacer/rotar/borrar/zoom), `BarraSimulacion` (reloj, avisos, velocidad; se expande hacia arriba), `Bienvenida`.
- `Editor` ahora recibe `pestana`, `onPestana`, `oscuro`, `onTema`, `ejemplos` (contenido de la pestaña) y `abrir`; `App` solo lo arma.
  El contenedor lleva las clases `editor` y `simulando` (el CSS de cables vivos depende de ellas). Fuentes Inter/JetBrains Mono por Google Fonts.
- Sin hacer todavía: limpiar CSS viejo que quedó sin uso (`.cabecera`, `.pestanas`, `.area`, `.marco`, `.bienvenida`).

Planes aparte (propuestas de Codex, revisadas y unidas a `main`; nada implementado todavía, ni la app ni instaladores): `docs/planes/APP-ESCRITORIO.md` (Tauri 2, Windows primero) y `docs/planes/WEB-DESCARGAS.md` (sitio informativo y descargas con Lovable y GitHub Releases). Los archivos del repo van con fin de línea LF (`.gitattributes`): si una rama trae diffs enormes, es CRLF.

Claude hace la interfaz (bloques 4–8). El agente externo (ChatGPT) hace la rutina de cierre y tareas chicas en
ramas `gpt/*`. Bloque 7 (guardar y exportar) confirmado; rutina de cierre hecha y unida a `main` (94 pruebas; informe de errores sin hallazgos
confirmados, solo un posible rAF activo al pausar, `useSimulacion.ts`, sin medir). Bloque 8 en curso (hecho: cartel de primeros pasos con `overa.bienvenida`, metadatos y `manifest.webmanifest`, ícono propio, README al día; falta la prueba con TP reales). Menú **Archivo** (`editor/MenuArchivo.tsx`):
- Archivo propio **`.ovc`** ("Overá circuito", JSON del esquema; `editor/archivo.ts`: `nombreArchivo`, `aTexto`,
  `leerArchivo` con aviso si la versión es más nueva). Ctrl+S guarda, Ctrl+O abre. Hecho.
- Mis esquemas: lista en localStorage `overa.esquemas` (por título; mismo título reemplaza). Hecho.
- Link para compartir: esquema comprimido (deflate-raw, base64url) en `#e=…`; App lo abre al cargar. Hecho.
- Exportar PDF (A4 con marco y rótulo, jsPDF cargado aparte), PNG (x3) y SVG (`editor/exportar.ts`: copia el SVG
  del lienzo con estilos calculados en tema claro, sin grilla ni zonas de toque). Hecho.
- Cables que se acomodan solos (`editor/rutear.ts`): al mover, rotar o empujar con flechas, `reacomodar` vuelve a
  trazar (A* en la grilla, sin pisar cajas de símbolos ni bornes ajenos, castiga correr encima de otro cable y los
  giros) los cables que llegan desde afuera a lo movido y los que quedan pasando por encima. Hecho.
- Aviso de bornes dibujados dos veces (`bornesRepetidos`, `avisoRepetidos` en `estado.ts`): cartel arriba del lienzo
  y el componente en rojo. Hecho.
- Ronda de ajustes pedida por Rodrigo (hecha):
  - Abrir acepta solo `.ovc` (`.cad` de CADe_SIMU anotado en pendientes: formato cerrado, faltan muestras).
  - Cables como el agua y el aceite: `rutear` busca primero sin correr encima de otro cable, sin doblar donde pasa
    otro, sin pasar por esquinas ajenas ni por el cuadro de entrada de bornes ajenos; si no hay camino, acepta pisar
    pagando caro. `reacomodar` hace una segunda pasada para los que quedaron encima.
  - Arrastrar un tramo de cable lo corre en paralelo (`tramoCercano`, `moverTramo` en `estado.ts`; si sale de un
    borne deja un tramito, como CADe_SIMU/draw.io).
  - Editor en color: símbolos en índigo/violeta (`--simbolo`, antes azul), designaciones (`--designacion`), selección en magenta (`--sel`).
    Cables con tensión brillan con el color de su conductor (`--brillo`).
  - Sin las tarjetas de abajo del panel de simulación: se acciona tocando el dibujo. La pestaña Ejemplos muestra
    el dibujo vivo (`VistaEjemplo.tsx`; encuadre en `editor/vista.ts`).
  - Simulación más liviana: `useSimulacion` pide `avanzar` solo en el próximo evento o cada 250 ms, y redibuja solo
    si cambia algo que se ve (ignora `tiempoMs` y `progreso`). El reloj es una referencia (`sim.reloj`) que lee el
    componente `Reloj` del panel. El brillo son tres trazos en capas (`path.brillo.b1-b3`), sin filtros.
  - Arrastrar tramos: solo del cable ya elegido, después de 8 px, y se corre lo mismo que el dedo.
- Importar `.cad` de CADe_SIMU (`editor/cadesimu.ts`, `importarCad`; pruebas con las muestras de Rodrigo en
  `editor/muestras-cad/`). Texto latin-1: `*<n>*<código>#<designación>##<8 bornes>*<23 números>#<texto>`, hasta
  `$$$`; números 8-9 = x,y (y 10-11 el otro extremo de un cable); 3 unidades = 1 cuadro. Cada código va a un
  símbolo de Overá (tabla `PIEZAS`; contactos 7000/7001/2006 según el aparato dueño; 8019 = 95-96 + 97-98). Los
  cables no se copian: se arman los nodos (cables 4000/4009/4010/4018/4019, uniones 4001, extremos sobre tramos)
  y se trazan con `rutear` siguiendo el árbol más corto. PLC, temporizador 10066, selector 6020 y otros se
  saltean con aviso. Sin rotación de símbolos (todos verticales). El "06- Plano Eléctrico" no va al repo.
- Tocar el hueco entre tramos de un cable ya no lo elige (`.lienzo .cable path.toque { fill: none }`).

Bloque 6 (simulación visual), confirmado y cerrado:
1. Contactos, pulsadores y demás que se dibujan abiertos o cerrados según el estado de la simulación. Hecho.
2. Cables coloreados según el potencial (AEA 90364: L1 castaño, L2 negro con borde claro en modo oscuro, L3 rojo,
   N celeste, PE verde con franja amarilla, + rojo con franja blanca, − azul oscuro; dos potenciales = corto en rojo punteado). Leyenda
   debajo del lienzo (`editor/Leyenda.tsx`) con los colores presentes. Hecho.
3. Accionar tocando el símbolo (pulsadores, selectores, setas, rearmar protecciones), como en CADe_SIMU. Hecho.
4. Bobinas, pilotos y motores encendidos a la vista (pilotos con su color, motor girando con su sentido y sus rpm
   de chapa, `parametros.rpm`, 1450 por defecto; el motor del simulador las ignora). Hecho.

Cómo quedó: `app/src/useSimulacion.ts` (hook que corre el motor; lo comparten `PanelSimulacion` y el lienzo),
`Lienzo` recibe `vivo` (la simulación), `Dibujo` recibe `estado` (EstadoDispositivo), `editor/vivo.ts`
(`clasePotencial`, `accionAlTocar`, con pruebas en `vivo.test.ts`). Estilos al final de `index.css`.
Textos y símbolos llevan un borde del color del fondo (`.halo`, `paint-order`). Con un cable a medio hacer, Supr/Borrar
o el botón "Descartar" del cartel lo descartan (Esc también, sin perder la selección). Un pulsador tocado en el
lienzo se suelta al levantar el mismo dedo (`pointerId`) o si la ventana pierde el foco. Con la pestaña Editor
oculta, la simulación se pausa (`useSimulacion(esquema, activa, pausada)`).
Tema claro/oscuro: botón ☾/☀ en la cabecera (`app/src/tema.ts`, atributo `data-tema` en <html>, localStorage
`overa.tema`; sin elegir sigue al sistema). Cada regla de modo oscuro de `index.css` está dos veces: dentro de
`@media (prefers-color-scheme: dark)` con `:root:not([data-tema='claro'])` y suelta con `:root[data-tema='oscuro']`.
Pendientes anotados para más adelante: tabla "Pendientes anotados" en `docs/PLAN.md`. Lo nuevo que surja va ahí.

### Cómo quedó la interfaz (bloques 4 y 5)

- `Componente.simbolo` (id del catálogo) y `Componente.bornes` (bornes que muestra). El motor los ignora.
- `app/src/editor/`: `simbolos.ts` (catálogo, geometría en cuadros de 20 px, `COLORES` de piloto), `estado.ts`
  (funciones puras: agregar, mover, rotar, borrar, renombrar, renumerar, cablear, referencias; pruebas en
  `estado.test.ts`), `Dibujo.tsx` (trazos IEC de cada símbolo), `Lienzo.tsx` (SVG: zoom, desplazar, arrastrar,
  cablear), `Paleta.tsx`, `Propiedades.tsx`, `seleccion.ts`, `Editor.tsx` (deshacer/rehacer, atajos, borrador en
  localStorage `overa.borrador`, botón Simular, prop `abrir={ esquema, n }` para abrir un ejemplo).
- Contactos: toman la designación del último aparato de su tipo. NA siempre 13-14 y NC siempre 11-12 sin importar
  el orden; si el aparato ya tiene uno de ese tipo, siguen 23-24 / 21-22 (sin números libres, va a un aparato
  nuevo). Temporizados 55-56 y 67-68. Al renombrar un contacto se renumera y los cables lo siguen.
- Cables: `Cable.puntos` (quiebres, el motor los ignora). Tocar el fondo al cablear deja un quiebre; terminar sobre
  un cable o hacerle doble clic pone una unión (`tipo: borne`, `simbolo: union`, borne "1", designación X1, X2…).
  Dos cables que se cruzan sin unión no se conectan.
- Selección: Shift+clic, rectángulo, Ctrl+A; mover, rotar, borrar, copiar/pegar/duplicar en grupo.
- Bobinas y pilotos: `parametros.tensionNominal` (220 Vca por defecto o 24 Vcc); pilotos con `parametros.color`.
  Referencias cruzadas debajo de cada bobina. Termomagnética y guardamotor con disparadores I> y térmico.
- `app/src/PanelSimulacion.tsx`: panel de mando (lo usan el editor y la pestaña Ejemplos).
- Ejemplos (`app/src/ejemplos/`): con dibujo completo. Las pruebas del motor los usan por nombre; en
  arranque-directo se conservan los ids w1, w3, w4, w6, w8, c4 y c6. Si se edita un ejemplo, corré `cargo test`.

### Cómo quedó el motor (bloques 1–3 y 5)

- Un aparato por designación (los símbolos con el mismo nombre comparten bornes). Nodos con
  unión de conjuntos sobre cables y contactos cerrados. Potenciales como máscara de bits
  L1=1, L2=2, L3=4, N=8, PE=16, + = 32, − = 64 (fuente `alimentacion_continua`, bornes "+" y "-", 24 Vcc).
- Bobinas y pilotos: con menos tensión que `tensionNominal` no cierran; con más, cierran y avisan
  (`TensionIncorrecta`). Juntar + con −, o continua con alterna, es cortocircuito.
- Reloj propio en ms con cola de eventos. Contactores cierran a 20 ms y abren a 15 ms.
  Temporizadores con `parametros.retardoMs` (5000 por defecto). Enclavamiento mecánico con
  `parametros.vincula` (dos contactores). Oscilación: más de 10 conmutaciones en 500 ms → falla.
- Motores: 3 bornes (U1 V1 W1, estrella interna), 6 bornes (U1-U2, V1-V2, W1-W2), monofásico
  (U1-U2). Trifásicos con fasores; un nodo flotante (centro de estrella) vale el promedio de los
  extremos opuestos conocidos. Secuencia directa → horario, inversa → antihorario, desequilibrio →
  falta de fase. 6 bornes: devanado ≈220 V → estrella, ≈380 V → triángulo.
- Falta de fase: el relé térmico o guardamotor cuyos polos tocan los nodos del motor dispara a los
  4 s (`RETARDO_FALTA_DE_FASE_MS`).
- Cortocircuito: se prueba abrir cada fusible / termomagnética / guardamotor que conduce; dispara el
  que elimina el corto dejando más bornes con tensión (el más cercano a la falla). Sin ninguno →
  falla que detiene la simulación.
- API para el navegador (`motor/src/lib.rs`): `new Simulacion(esquema)`, `accionar(accion)`,
  `avanzar(ms)`, `msHastaProximoEvento()`, `estado()`.

### Licencia (6 dic 2026)

Rodrigo eligió **PolyForm Noncommercial 1.0.0** (gratis para uso no comercial; el uso comercial necesita su permiso, para poder cobrar un porcentaje o una licencia). Archivos: `LICENSE` (texto oficial con «Required Notice»), `CONTRIBUTING.md` (los aportes quedan bajo la misma licencia y el autor puede relicenciarlos), `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CITATION.cff`, plantillas en `.github/`, sección Licencia y badge en el README, `license` en `motor/Cargo.toml` y `app/package.json`. Todo agente: no copies código ni íconos de terceros, y avisale a Rodrigo antes de agregar dependencias con licencia que no sea compatible (GPL/AGPL). Un cambio de licencia futuro solo vale para versiones nuevas.
