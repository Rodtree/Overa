# Overá — simulador eléctrico

Simulador web de circuitos de **mando y potencia** bajo norma IRAM 2010 / IEC 60617, pensado para
estudiantes y docentes de tecnicaturas en Automatización, Robótica y Electricidad. Corre en el
navegador de la PC o del celular, sin instalar nada.

**▶ Probalo en https://rodtree.github.io/Overa/**

> En desarrollo. El motor de simulación está completo (bloques 0 a 3). Falta la interfaz para dibujar
> tus propios esquemas: por ahora la página trae circuitos de ejemplo para accionar.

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
| 4. Lienzo | Dibujar, mover, rotar y cablear componentes | Próximo |
| 5. Símbolos | Set IEC completo, propiedades, referencias cruzadas | |
| 6. Simulación visual | Colores por fase, motor animado y panel de fallas sobre el esquema | |
| 7. Guardar y exportar | Guardado, archivo, link para compartir, PDF/SVG/PNG | |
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
Tres circuitos de ejemplo que te dejan probar todas las funcionalidades del motor:
- **Arranque directo**: pulsar S1 para arrancar, retención por 13-14, parada con S0, disparo del térmico.
- **Inversión de giro**: doble enclavamiento; para cambiar de sentido hay que parar. Podés quemar un fusible y ver cómo el motor entra en falta de fase y a los 4 s dispara el relé térmico.
- **Estrella-triángulo**: arranca en estrella y a los 4 s pasa a triángulo. En la cámara lenta podés ver la transición.

### ¿Para qué sirven la cámara lenta y el paso a paso?
La simulación corre en tiempo real, pero podés hacerla más lenta:
- **Cámara lenta**: aceleras o reducís el tiempo, desde muy lenta hasta normal. En la "muy lenta ×0,01" se ven todos los retardos de conmutación y las transiciones.
- **Paso a paso**: con la velocidad en pausa podés avanzar solo un cambio a la vez con el botón "Siguiente cambio ▸". Úsalo para entender la secuencia exacta de enclavamientos y temporizadores.

### ¿Qué pasa cuando se dispara una protección?
Las protecciones (fusibles, termomagnéticas, guardamotores, relé térmico) se disparan solas si detectan una falla:
- **Cortocircuito**: se dispara la protección que está en el camino del corto. El motor queda en falta de fase y a los 4 s dispara el térmico que lo protege.
- **Falta de fase**: cuando falta una fase, el motor no gira y el térmico que lo protege dispara a los 4 s.
- **Sobrecarga**: podés disparar el térmico manualmente para simular una sobrecarga. Cuando está disparado, el contacto 95-96 se abre y el 97-98 se cierra, encendiendo la luz piloto de falla.

### ¿Cómo se rearma una protección?
Las protecciones disparadas se rearman a mano con un botón:
- **Fusible**: aparece el botón "Reponer" (está quemado, no se arregla con un rearmado).
- **Resto de protecciones**: aparece el botón "Rearmar" (el térmico, la termomagnética, el guardamotor). Cuando está disparado, 95-96 está abierto y 97-98 cerrado (encendiendo la luz de falla). Al rearmar, vuelve al estado normal.

### ¿Cómo probar los ejemplos?
Cada ejemplo ya viene con una ayuda explicando qué hacer:
- Abrí el circuito desde el menú desplegable.
- **Mantén apretado** los pulsadores (NA/NC/selector/emergencia) para ver el efecto en tiempo real.
- **Dispará** una protección con el botón "Disparar" para ver qué pasa, y **rearma** después con "Rearmar".
- **Usá la cámara lenta** en ejemplos como estrella-triángulo para ver claramente la transición de estrella a triángulo.

## Autor

Rodrigo ([@Rodtree](https://github.com/Rodtree)), estudiante de la Tecnicatura Superior en Automatización y Robótica.
