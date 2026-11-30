# Overá — instrucciones para agentes

Este archivo lo leen los agentes de programación (Claude Code, OpenCode y otros). `CLAUDE.md`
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
| 6. Simulación visual | Pendiente |
| 7. Guardar y exportar | Pendiente |
| 8. Publicación | Pendiente |

### Paso actual

Decidido: Claude hace la interfaz (bloques 4–8); OpenCode queda para tareas chicas en ramas `opencode/*`.
Bloque 4 confirmado. Bloque 5 en curso, en este orden: (1) motor: fuente de 24 Vcc (+ y −) y tensión nominal
por bobina; (2) set IEC prolijo (guardamotor magnetotérmico, termomagnética, auxiliares 13-14/21-22) y propiedades
(color de luz piloto); (3) referencias cruzadas bajo las bobinas; (4) abrir los ejemplos en el editor.
Componentes nuevos (presostato, termostato, otros temporizadores) quedan para la etapa 2.
- (1) Hecho: `alimentacion_continua` (bornes "+" y "-", símbolo `fuente_continua`, designación G), potenciales
  `Mas`/`Menos` (bits 32 y 64), `parametros.tensionNominal` (220 por defecto, 24 para continua). Con menos
  tensión que la nominal la bobina no cierra; con más, cierra y avisa. Pruebas en `motor/tests/continua.rs`.
- (2) Hecho: termomagnética y guardamotor con disparadores magnético (I>) y térmico; el guardamotor suma el
  mando manual y sus contactos 13-14 / 21-22 en la paleta. `parametros.color` de la luz piloto (rojo, verde,
  amarillo, azul, blanco; código IEC RD/GN/YE/BU/WH en `COLORES` de `simbolos.ts`). El motor lo ignora.
- (3) Hecho: referencias cruzadas debajo de cada bobina (`referencias()` en `estado.ts`, con prueba): polos,
  NA y NC del mismo aparato dibujados en otros símbolos.
- (4) Hecho: los tres ejemplos tienen dibujo (un símbolo por componente, uniones X1… y quiebres). Botón
  "Abrir en el editor" en Ejemplos: `Editor` recibe `abrir={ esquema, n }` y lo abre con un paso de deshacer.
  Las pruebas del motor siguen usando los mismos JSON (por nombre; w1, w3, w4, w6, w8, c4 y c6 se conservan
  en arranque-directo). Si se edita un ejemplo a mano, corré `cargo test`.
- Numeración de contactos (pedido de Rodrigo): NA siempre 13-14 y NC siempre 11-12, sin importar el orden en
  que se dibujan; si el aparato ya tiene uno de ese tipo, sigue 23-24 / 21-22 (dos contactos no comparten borne).
  Temporizados 55-56 y 67-68. El motor ya no rechaza 11-12 junto a 13-14 (se quitó `ContactoAmbiguo`).
- Bloque 5 confirmado por Rodrigo. Rutina de cierre: tarea 3 (errores) hecha y corregida; faltan las tareas 1
  (pruebas extra, rama `opencode/pruebas-bloque-5`, solo local hasta que la suba) y 2 (preguntas frecuentes,
  rama `gpt/faq-bloque-5`).
- Próximo: bloque 6 (simulación visual), cuando Rodrigo diga.
Cómo quedó el editor (bloque 4):
- `Componente.simbolo` (id del catálogo) y `Componente.bornes` (bornes que muestra). El motor los ignora.
- `app/src/editor/`: `simbolos.ts` (catálogo y geometría en cuadros de 20 px), `estado.ts` (funciones puras:
  agregar, mover, rotar, borrar, renombrar, renumerar, cablear; pruebas en `estado.test.ts`), `Dibujo.tsx`
  (trazos de cada símbolo), `Lienzo.tsx` (SVG: zoom con rueda, desplazar con el fondo, arrastrar, cablear
  borne → borne), `Paleta.tsx`, `Propiedades.tsx`, `Editor.tsx` (deshacer/rehacer, atajos R, Supr, Esc,
  Ctrl+Z/Y, borrador en localStorage `overa.borrador`, botón Simular).
- Los contactos y polos toman la designación del último aparato de su tipo. Auxiliares NA 13-14 y NC 11-12 (los
  repetidos siguen 23-24 / 21-22); temporizados 55-56 y 67-68. Al renombrar un contacto se renumera.
- Cables: `Cable.puntos` (quiebres, el motor los ignora). Al cablear, tocar el fondo deja un quiebre; terminar
  sobre un cable o hacerle doble clic pone un punto de unión (componente `tipo: borne`, `simbolo: union`,
  borne "1", designación X1, X2… única) y lo parte en dos. Dos cables que se cruzan sin unión no se conectan.
- Selección (`app/src/editor/seleccion.ts`): Shift+clic, rectángulo arrastrando el fondo con el mouse, Ctrl+A.
  El lienzo se desplaza con la rueda o el botón derecho (táctil: un dedo; dos dedos hacen zoom). Grupo: mover
  (arrastre o flechas), rotar (R), borrar, copiar/pegar/duplicar (Ctrl+C/V/D; un aparato copiado con su símbolo
  principal pasa a ser uno nuevo). Se puede arrastrar desde la paleta al lienzo.
- `app/src/PanelSimulacion.tsx`: panel de mando (lo usan el editor y la pestaña Ejemplos).
- Pendiente para el bloque 5: set IEC prolijo, referencias cruzadas, abrir los ejemplos en el editor (rescatar el
  botón de la rama rechazada `opencode/ejemplos-en-editor`, que rompió los ejemplos), alimentación de continua
  24 Vcc (+ y −) con tensión nominal elegible por bobina (220 Vca / 24 Vcc) en el motor.
- Ideas pendientes con su bloque: tabla "Pendientes anotados" en `docs/PLAN.md`. Lo nuevo que surja va ahí.
- Bloque 6: contactos que se dibujan abiertos/cerrados, cables con color de fase, accionar tocando el símbolo.

### Cómo quedó el motor (bloques 1–3)

- Un aparato por designación (los símbolos con el mismo nombre comparten bornes). Nodos con
  unión de conjuntos sobre cables y contactos cerrados. Potenciales como máscara de bits
  L1=1, L2=2, L3=4, N=8, PE=16.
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
