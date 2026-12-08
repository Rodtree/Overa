# Interfaz nueva (Lovable) y bloques 6 a 8

Estado de la interfaz nueva, menú Archivo, importación de `.cad`, simulación visual y ajustes pedidos por Rodrigo. Movido desde `AGENTS.md`.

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
