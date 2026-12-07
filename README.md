# Overá — simulador eléctrico

[![Licencia: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/licencia-PolyForm%20Noncommercial%201.0.0-blue)](LICENSE)

Simulador web de circuitos de **mando y potencia** bajo norma IRAM 2010 / IEC 60617, pensado para
estudiantes y docentes de tecnicaturas en Automatización, Robótica y Electricidad. Corre en el
navegador de la PC o del celular, sin instalar nada.

**▶ Probalo en https://rodtree.github.io/Overa/**

> En desarrollo. Ya se pueden dibujar, cablear y simular esquemas completos, guardarlos, compartirlos,
> exportarlos y abrir archivos `.cad` de CADe_SIMU. Falta probarlo con trabajos prácticos reales de la cursada.

## Por qué otro simulador

La idea es superar a CADe_SIMU donde más falla:

- **Simulación confiable**: cada comportamiento tiene pruebas automáticas, incluidos dos errores
  conocidos de CADe_SIMU (el 95-96 que no conduce y el estrella-triángulo que exige un puente falso).
- **Errores explicados**: ante un cortocircuito actúa la protección que corresponde y se avisa en
  castellano qué pasó, en vez de frenar todo con un cartel.
- **Tiempo real**: los temporizadores no dependen de la velocidad de la computadora, y se puede ver
  todo en cámara lenta o paso a paso.
- **Sin Windows ni clave**: abre con un link.

## Qué simula hoy

| Tema | Detalle |
| --- | --- |
| Mando | Pulsadores NA/NC, seta de emergencia, selectores, contactores, relés auxiliares, pilotos |
| Tiempo | Contactores con retardo real de cierre y apertura, temporizadores a la conexión y a la desconexión |
| Enclavamientos | Eléctricos (por contactos) y mecánicos (entre dos contactores) |
| Motores | Trifásicos de 3 y 6 bornes y monofásicos: sentido de giro, estrella o triángulo, falta de fase |
| Protecciones | Fusibles, termomagnéticas, guardamotores y relé térmico, que disparan solos ante un cortocircuito o una falta de fase |
| Fallas | Cortocircuitos, circuitos oscilantes y tensión incorrecta en bobinas |

### Ejemplos de la página

- **Arranque directo**: marcha con S1, retención por 13-14, parada con S0 y disparo del térmico.
- **Inversión de giro**: doble enclavamiento; quemar un solo fusible deja el motor en falta de fase y
  a los 4 s dispara el relé térmico.
- **Estrella-triángulo**: arranca en estrella y a los 4 s pasa a triángulo, sin pasar nunca por un corto.

## Hoja de ruta

| Bloque | Qué incluye | Estado |
| --- | --- | --- |
| 0. Esqueleto | Motor en Rust + página web + publicación automática | ✅ |
| 1. Red y mando | Nodos, potenciales, contactores, relé térmico | ✅ |
| 2. Tiempo | Retardos, temporizadores, enclavamientos, oscilación | ✅ |
| 3. Potencia y fallas | Motores, sentido de giro, estrella/triángulo, protecciones | ✅ |
| 4. Lienzo | Dibujar, mover, rotar y cablear componentes | ✅ |
| 5. Símbolos | Set IEC completo, propiedades, referencias cruzadas | ✅ |
| 6. Simulación visual | Colores por fase, motor animado y panel de fallas sobre el esquema | ✅ |
| 7. Guardar y exportar | Guardado, archivo, link para compartir, PDF/SVG/PNG | ✅ |
| 8. Publicación | Prueba con trabajos prácticos reales de la cursada | |

El plan completo, con el modelo de simulación y las decisiones de diseño, está en
[`docs/PLAN.md`](docs/PLAN.md).

## Cómo está hecho

El **motor** está escrito en Rust y se compila a WebAssembly para correr en el navegador. Decide todo
lo eléctrico: qué potencial hay en cada punto, qué aparato está energizado, hacia dónde gira cada
motor y qué protección dispara. La **interfaz** (React + TypeScript) solo dibuja y le manda las
acciones del usuario. Los tipos de TypeScript se generan desde Rust, así que si el motor cambia, la
interfaz no compila hasta adaptarse.

| Carpeta | Qué es |
| --- | --- |
| `motor/` | Motor de simulación en Rust y sus pruebas (`motor/tests/`) |
| `app/` | Interfaz web en React + TypeScript (Vite) |
| `app/src/ejemplos/` | Esquemas de ejemplo; los usan la app y las pruebas del motor |
| `docs/PLAN.md` | Plan completo del proyecto |
| `AGENTS.md` | Instrucciones y progreso para agentes de programación (Claude Code, OpenCode) |
| `.github/workflows/` | Pruebas, compilación y publicación automáticas |

### Publicación automática

Cada push a `main` dispara GitHub Actions, que revisa el formato y el estilo del motor, corre todas
las pruebas, compila el motor a WebAssembly, compila la app y la publica en GitHub Pages. Si un paso
falla, no se publica nada y el paso en rojo dentro de **Actions** dice qué pasó.

### Trabajar en tu PC

Requiere [Rust](https://rustup.rs), `wasm-pack` y Node 22.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack

cargo test                                  # pruebas del motor
wasm-pack build motor --release --target web --out-dir ../app/src/motor-pkg --out-name motor
cd app
npm ci
npm test                                    # pruebas de la app
npm run dev                                 # abre la app en http://localhost:5173
```

## Preguntas frecuentes

### ¿Qué ejemplos hay en la página?
Tres circuitos para probar lo que simula el motor:
- **Arranque directo**: S1 arranca, 13-14 retiene, S0 para y se puede disparar el térmico.
- **Inversión de giro**: doble enclavamiento; para cambiar de sentido hay que parar con S0. Si quemás un solo fusible (F3, F4 o F5), el motor queda en falta de fase y a los 4 s dispara el relé térmico.
- **Estrella-triángulo**: arranca en estrella y a los 4 s pasa a triángulo.

Cada ejemplo trae debajo una ayuda con qué probar.

### ¿Para qué sirven la cámara lenta y el paso a paso?
La simulación corre en tiempo real, y la podés frenar para ver detalles:
- **Cámara lenta** (×0,1 y ×0,01): en la más lenta se ven los retardos de cada contactor (cierra a los 20 ms y abre a los 15 ms), por ejemplo cuando KM2 suelta antes de que cierre KM3 en el estrella-triángulo.
- **Paso a paso**: en Pausa aparece el botón "Siguiente cambio ▸", que avanza justo hasta el próximo cambio. Sirve para seguir la secuencia exacta de enclavamientos y temporizadores.

### ¿Cómo se accionan los pulsadores?
- **Pulsadores NA y NC**: hay que **mantenerlos apretados**, como en el tablero real. Al soltar vuelven a reposo.
- **Selectores y seta de emergencia**: se accionan con un clic y quedan en esa posición hasta el siguiente clic.

### ¿Qué pasa cuando dispara una protección?
- **Cortocircuito**: dispara sola la protección más cercana a la falla (fusible, termomagnética o guardamotor) y aparece un aviso. Lo que está aguas abajo queda sin tensión.
- **Falta de fase**: el motor no gira y zumba; a los 4 s dispara el relé térmico o el guardamotor que lo protege.
- **Sobrecarga**: se simula con el botón "Disparar" del relé térmico. Su contacto 95-96 abre (corta el mando) y el 97-98 cierra (enciende el piloto de falla).

### ¿Cómo se rearma?
- **Fusible**: botón "Reponer".
- **Relé térmico, termomagnética y guardamotor**: botón "Rearmar".
- Si la falla sigue presente (por ejemplo, el cortocircuito), la protección vuelve a disparar en el acto.

### ¿Dónde encuentro la fuente de 24 Vcc?
- En la paleta del editor, en **Alimentación**. Tiene los bornes **+** y **−**.

### ¿Qué tensión nominal tienen bobinas y pilotos?
- En **Propiedades** podés elegir **220 Vca** o **24 Vcc**. Con menos tensión que la nominal, las bobinas no cierran y los pilotos no se encienden; con más, cierran o se encienden y aparece un aviso.

### ¿Qué pasa si hay un cortocircuito en continua?
- Juntar **+** con **−**, o conectar continua con alterna, produce un cortocircuito. Si ninguna protección lo corta, la simulación se detiene.

### ¿Cómo se numeran los contactos?
- Los NA empiezan en **13-14** y los NC en **11-12**, sin importar el orden en que los dibujes; otro NA usa **23-24** y otro NC, **21-22**. En temporizadores, los NC son **55-56** y los NA **67-68**. Para cambiar el número, editá **Número de contacto** en **Propiedades**.

### ¿Qué muestran las referencias bajo una bobina?
- Los polos y contactos NA/NC del mismo aparato que dibujaste en otros símbolos.

### ¿Qué colores puede tener la luz piloto?
- Rojo (**RD**), verde (**GN**), amarillo (**YE**), azul (**BU**) y blanco (**WH**). Elegí el color en **Propiedades**.

### ¿Cómo abro un ejemplo en el editor?
- En la pestaña **Ejemplos**, elegí **Abrir en el editor**. Lo que tenías dibujado vuelve con **Ctrl+Z**.

### ¿Qué representan I> y el símbolo térmico?
- **I>** representa el disparador magnético y el símbolo inferior, el disparador térmico (bimetal). El guardamotor también muestra el accionamiento manual.

### ¿Qué significa el color de cada cable?
- En la simulación: **L1** castaño, **L2** negro, **L3** rojo, **N** celeste y **PE** verde-amarillo. En continua, **+** es rojo con franja blanca y **−** azul oscuro. Si se juntan potenciales distintos, el cable se ve como un cortocircuito rojo punteado. La leyenda debajo del lienzo muestra solo los colores presentes.

### ¿Cómo acciono los aparatos tocando el dibujo mientras simulo?
- Los pulsadores NA y NC actúan mientras los mantenés apretados. La seta y el selector alternan con cada toque. El fusible y el relé térmico se disparan o se rearman; la termomagnética y el guardamotor alternan entre abierto y cerrado, y si están disparados se rearman.

### ¿Qué muestran las bobinas, el piloto y el motor?
- La bobina se resalta cuando está energizada y el piloto se ilumina con el color elegido. Cuando gira, el motor muestra el sentido, las rpm nominales de chapa y la conexión **Y** o **Δ**; si le falta una fase, muestra ese aviso. Las rpm de chapa se editan en **Propiedades**.

### ¿Por qué las rpm no cambian con la carga?
- El motor muestra las rpm nominales de chapa, pero todavía no modela cómo varían con la carga o el arranque. Eso queda para la etapa 2.

### ¿Cómo descarto un cable a medio hacer?
- Usá **Esc**, **Supr**, **Borrar** o el botón **Descartar** del cartel.

### ¿Qué es un archivo `.ovc` y cómo lo guardo o abro?
- Es un esquema de Overá en formato JSON. En **Archivo > Guardar archivo** lo descargás; también podés usar **Ctrl+S**. Para abrirlo, elegí **Archivo > Abrir archivo** o usá **Ctrl+O**.

### ¿Dónde se guardan Mis esquemas?
- Quedan en el navegador de esa computadora. Si borrás los datos del sitio en el navegador, se pierden. Para llevarlos a otra compu, usá **Guardar archivo**.

### ¿Cómo comparto un esquema con un link?
- **Archivo > Copiar link para compartir** copia un link con el esquema comprimido. Al abrirlo, Overá carga ese esquema. Si el link supera los 8000 caracteres, algunas apps de mensajes pueden cortarlo; en ese caso, mandá el archivo `.ovc`.

### ¿Puedo exportar el dibujo?
- Sí: desde **Archivo**, exportalo como PDF A4, PNG o SVG vectorial.

### ¿Qué se importa de un archivo de CADe_SIMU (`.cad`)?
- Se convierten los elementos que Overá reconoce, como redes, motores, bobinas, contactores, protecciones, pulsadores, pilotos y algunos contactos. Los PLC, selectores, temporizadores y otros elementos no reconocidos se saltean con un aviso. Los cables se vuelven a trazar automáticamente; revisalos al abrir el archivo.

### ¿Qué pasa con los cables al mover componentes?
- Los cables afectados se reacomodan solos. Para correr uno en paralelo, elegilo con un toque y después arrastrá uno de sus tramos.

### ¿Cómo cambio el color de los componentes?
- Abrí **Color** y elegí si querés pintar los **Elegidos** o **Todos**. Volver al color predeterminado lo quita. El color es solo para el dibujo en pantalla: al exportar sale todo en negro.

### ¿Cómo uso Overá en el celular?
- Abrí la paleta o las propiedades desde la barra. Los paneles aparecen como hojas desde abajo: tocá el asa para cambiar entre tamaños o arrastrala para agrandar, achicar o cerrar. En **⋯** están Ejemplos, Color, tema y Ayuda. Para cablear, tocá un borne y después otro; **Cancelar** descarta el cable pendiente. Usá dos dedos para hacer zoom.

### ¿Dónde encuentro la ayuda y los atajos?
- En la compu, abrí **Ayuda y atajos** desde el riel derecho; en el celular, desde **⋯ > Ayuda y atajos**. Ahí están los pasos de uso y la lista de atajos.

## Licencia

Overá es de **código disponible, gratis para uso no comercial**, bajo
[PolyForm Noncommercial 1.0.0](LICENSE). Podés usarlo, estudiarlo, modificarlo y compartirlo para
estudiar, enseñar, investigar, practicar o por afición (escuelas, institutos y universidades incluidos).
**Cualquier uso comercial** (venderlo, ofrecerlo como servicio, incluirlo en un producto pago, etc.)
necesita un permiso aparte del autor: escribí a través de un [issue](https://github.com/Rodtree/Overa/issues)
o por el perfil de GitHub.

No es una licencia «open source» en el sentido estricto de la OSI, porque restringe el uso comercial.
CADe_SIMU es un programa de sus autores; Overá no copia su código ni sus íconos, los símbolos se
dibujan según IEC 60617 / IRAM 2010.

## Autor

Rodrigo ([@Rodtree](https://github.com/Rodtree)), estudiante de la Tecnicatura Superior en Automatización y Robótica.

© 2026 Rodrigo Maximiliano Galarza.
