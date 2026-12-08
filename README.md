<div align="center">

<img src="docs/imagenes/vista-previa.png" alt="Overá: simulador web de circuitos de mando y potencia" width="720">

# Overá

**Simulador web de circuitos de mando y potencia** bajo norma IRAM 2010 / IEC 60617.<br>
Dibujá, cableá y simulá tableros eléctricos en el navegador de la PC o del celular. Sin instalar nada.

[**▶ Probalo ahora**](https://rodtree.github.io/Overa/) ·
[Preguntas frecuentes](docs/FAQ.md) ·
[Hoja de ruta](ROADMAP.md) ·
[Documentación](docs/README.md)

[![Flujo](https://img.shields.io/github/actions/workflow/status/Rodtree/Overa/compilar-y-publicar.yml?branch=main&label=flujo&style=flat-square)](https://github.com/Rodtree/Overa/actions/workflows/compilar-y-publicar.yml)
[![CodeQL](https://img.shields.io/github/actions/workflow/status/Rodtree/Overa/codeql.yml?branch=main&label=CodeQL&style=flat-square)](https://github.com/Rodtree/Overa/actions/workflows/codeql.yml)
[![Licencia](https://img.shields.io/badge/licencia-PolyForm%20Noncommercial%201.0.0-4a3fb8?style=flat-square)](LICENSE)
![Motor](https://img.shields.io/badge/motor-Rust%20%2B%20WebAssembly-dea584?style=flat-square)
![Interfaz](https://img.shields.io/badge/interfaz-React%20%2B%20TypeScript-3178c6?style=flat-square)

</div>

---

## Empezá en tres pasos

1. [Abrí Overá](https://rodtree.github.io/Overa/) desde la PC o el celular.
2. Entrá a **Ejemplos** y elegí un circuito para ver cómo funciona.
3. Tocá **Abrir en el editor** para modificarlo y probar tus cambios.

## En esta página

[Qué simula](#qué-simula-hoy) · [Ejemplos](#ejemplos-de-la-página) · [Cómo funciona](#cómo-está-hecho) ·
[Probarlo en tu PC](#trabajar-en-tu-pc) · [Colaborar](#colaborar)

## Qué aporta Overá

Overá es un simulador web de circuitos de mando y potencia, con el motor eléctrico separado de la interfaz:

- **Pruebas automáticas.** El motor tiene pruebas para sus comportamientos principales.
- **Fallas explicadas.** Ante un cortocircuito actúa la protección que corresponde y aparece un aviso
  en castellano.
- **Tiempo real.** Los temporizadores no dependen de la velocidad de la computadora, se ve cuánto falta
  para que actúen, y todo se puede mirar en cámara lenta o paso a paso.
- **Sensores con ambiente.** Termostatos, presostatos y detectores reaccionan a variables que movés
  con un deslizador (temperatura, presión, vacío, nivel, luz, distancia).
- **Sin instalación.** Abrilo desde el navegador, en la PC o el celular.

## Qué simula hoy

| Tema | Detalle |
| --- | --- |
| Alimentación | Red trifásica 3×380/220 V, monofásica 220 V y fuente de continua 24 Vcc |
| Mando | Pulsadores NA/NC, seta de emergencia, selectores, conmutadores de posiciones y de cruce, pilotos |
| Contactores y relés | Contactores y relés auxiliares con retardo real de cierre y apertura, enclavamiento mecánico, relé de impulsos |
| Contactos | Genéricos enlazados por nombre al aparato dueño (NA y NC de 1 a 4 polos) |
| Temporizadores | A la conexión y a la desconexión, conexión-desconexión, pulso a la conexión y a la desconexión, intermitente, estrella-triángulo y contador; con bobina o como bloque funcional con gráfico de tiempos, con tiempos en s o ms y cuenta visible |
| Sensores | Final de carrera, presostato, vacuostato, detectores inductivo, capacitivo y magnético, termostato y barrera fotoeléctrica; a mano o según una variable con consigna e histéresis |
| Protecciones | Fusibles, termomagnéticas de 1 a 4 polos, diferencial y diferencial-termomagnética, guardamotores y relé térmico |
| Motores | Trifásicos de 3 y 6 bornes y monofásicos: sentido de giro, estrella o triángulo, falta de fase |
| Fallas | Cortocircuitos, circuitos oscilantes y tensión incorrecta en bobinas |
| Archivos | Guardar `.ovc`, Mis esquemas, link para compartir, exportar PDF, PNG y SVG, importar `.cad` de CADe_SIMU |

En la simulación, fusibles, termomagnéticas y guardamotores actúan ante cortocircuitos. La falta de fase
del motor puede disparar el relé térmico o el guardamotor. La sobrecarga se prueba con la acción manual
**Disparar** del relé térmico; no se calcula como una carga variable del motor.

### Ejemplos de la página

- **Arranque directo:** marcha con S1, retención por 13-14, parada con S0 y disparo del térmico.
- **Inversión de giro:** doble enclavamiento; al fundir un solo fusible, el motor queda en falta de fase y
  a los 4 s dispara el relé térmico.
- **Estrella-triángulo:** arranca en estrella y a los 4 s pasa a triángulo, sin pasar nunca por un corto.

## Cómo está hecho

```mermaid
flowchart LR
    U["Interfaz<br/>React + TypeScript<br/>dibuja y recibe clics"] -- "esquema + acciones" --> M["Motor<br/>Rust → WebAssembly<br/>decide todo lo eléctrico"]
    M -- "estado, fallas y avisos" --> U
```

El **motor** decide qué potencial hay en cada punto, qué aparato está energizado, hacia dónde gira cada
motor y qué protección dispara. La **interfaz** solo dibuja y le manda las acciones del usuario. Los tipos
de TypeScript se generan desde Rust: si el motor cambia, la interfaz no compila hasta adaptarse.
Más detalle en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

### Mapa del repo

| Carpeta o archivo | Qué es |
| --- | --- |
| [`motor/`](motor) | Motor de simulación en Rust y sus pruebas (`motor/tests/`) |
| [`app/`](app) | Interfaz web (React + TypeScript + Vite) |
| [`app/src/ejemplos/`](app/src/ejemplos) | Esquemas de ejemplo; los usan la app y las pruebas del motor |
| [`docs/`](docs) | Documentación: arquitectura, plan, guías, preguntas frecuentes, informes e historial |
| [`ROADMAP.md`](ROADMAP.md) / [`CHANGELOG.md`](CHANGELOG.md) | Hoja de ruta y cambios |
| [`AGENTS.md`](AGENTS.md) | Instrucciones y progreso para agentes de programación (Claude, Codex) |
| [`.github/`](.github) | Flujos de GitHub (pruebas, publicación, CodeQL), Dependabot y plantillas |

### Publicación automática

Cada push a `main` corre el formato y el análisis del motor, todas las pruebas, compila el motor a
WebAssembly y la app, y la publica en GitHub Pages. Si un paso falla, no se publica nada y el paso en rojo
dentro de **Actions** dice qué pasó.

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

## Hoja de ruta

Overá avanza de a un bloque por vez, y cada uno lo prueba el autor en la página publicada antes de seguir.
Hoy están hechos el motor, el editor, la simulación visual, guardar y exportar, y los componentes de
sensores, polos, diferencial, conmutadores, temporizadores, contador y relés de falta y secuencia de fase.
Sigue la potencia extra (transformador de mando y motor Dahlander) y la prueba con trabajos prácticos
reales. El detalle está en [`ROADMAP.md`](ROADMAP.md) y el plan completo en
[`docs/PLAN.md`](docs/PLAN.md).

## Colaborar

Los aportes son bienvenidos: leé [`CONTRIBUTING.md`](CONTRIBUTING.md) y el
[código de conducta](CODE_OF_CONDUCT.md). Para errores o ideas, abrí un
[issue](https://github.com/Rodtree/Overa/issues/new/choose). Fallas de seguridad: ver [`SECURITY.md`](SECURITY.md).

## Licencia

Overá es de **código disponible, gratis para uso no comercial**, bajo
[PolyForm Noncommercial 1.0.0](LICENSE). Podés usarlo, estudiarlo, modificarlo y compartirlo para
estudiar, enseñar, investigar, practicar o por afición (escuelas, institutos y universidades incluidos).
**Cualquier uso comercial** (venderlo, ofrecerlo como servicio, incluirlo en un producto pago, etc.)
necesita un permiso aparte del autor: escribile a [rodrigo.profesion60@gmail.com](mailto:rodrigo.profesion60@gmail.com).

No es una licencia «open source» en el sentido estricto de la OSI, porque restringe el uso comercial.
CADe_SIMU es un programa de sus autores; Overá no copia su código ni sus íconos: los símbolos se
dibujan según IEC 60617 / IRAM 2010. Para citar el proyecto, ver [`CITATION.cff`](CITATION.cff).

## Autor

[@Rodtree](https://github.com/Rodtree)

