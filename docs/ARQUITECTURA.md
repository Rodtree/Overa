# Arquitectura

Overá son dos piezas separadas que se hablan por un contrato fijo:

```
┌──────────────────────────────┐   esquema + acciones    ┌───────────────────────────────┐
│ Interfaz (TypeScript/React)  │ ──────────────────────▶ │ Motor (Rust → WebAssembly)    │
│ dibuja, recibe clics         │ ◀────────────────────── │ decide todo lo eléctrico      │
└──────────────────────────────┘  estado, fallas, avisos └───────────────────────────────┘
```

**Regla de oro:** la interfaz no decide nada eléctrico. Si algo depende de tensiones, contactos,
tiempos o protecciones, vive en el motor y tiene su prueba en `motor/tests/`.

## Mapa del repo

```
Overa/
├── motor/                  Motor de simulación (Rust)
│   ├── src/
│   │   ├── lib.rs          API para el navegador (wasm-bindgen): Simulacion, revisarEsquema
│   │   ├── esquema.rs      Tipos del esquema: Componente, Cable, Parametros, TipoComponente
│   │   ├── bornes.rs       Bornes válidos de cada tipo (IEC 60947) y polos
│   │   ├── validacion.rs   Revisión de un esquema antes de simularlo
│   │   └── simulacion.rs   Simulador: nodos, potenciales, tiempo, fallas, estado
│   └── tests/              Pruebas por tema (mando, tiempo, potencia, sensores, variables…)
├── app/                    Interfaz (React + TypeScript + Vite)
│   ├── src/
│   │   ├── motor.ts        Puente con el motor compilado (carga única)
│   │   ├── useSimulacion.ts Hook que corre la simulación y avisa a la pantalla
│   │   ├── editor/         Lienzo, símbolos, propiedades, archivos, exportar, importar .cad
│   │   ├── shell/          Estructura de la pantalla: barras, paneles, ayuda, tema
│   │   └── ejemplos/       Esquemas JSON de ejemplo (los usan la app y las pruebas del motor)
│   └── public/             Íconos y manifiesto
├── docs/                   Documentación (ver docs/README.md)
├── .github/                Flujos de GitHub, plantillas y Dependabot
├── AGENTS.md               Instrucciones y progreso para agentes (Claude, Codex)
└── README.md               Portada
```

## Flujo de datos

1. La persona dibuja un esquema en el **editor**. El esquema es un JSON: componentes (con
   `tipo`, `nombre`, `parametros`), y cables (`desde`/`hasta` con componente y borne).
   `Componente.simbolo`, `bornes` y `Cable.puntos` son solo de dibujo; el motor los ignora.
2. Al tocar **Simular**, `useSimulacion` pide al motor una `Simulacion` con ese esquema. Si el esquema
   tiene errores, el motor devuelve un mensaje por línea y la interfaz los muestra.
3. La interfaz llama a `accionar` (presionar, soltar, alternar, disparar, rearmar, fijar variable) y a
   `avanzar(ms)`. Cada llamada devuelve un `EstadoSimulacion`: dispositivos (energizados, abiertos o
   cerrados, progreso de temporizadores…), potenciales de cada cable, advertencias y fallas.
4. El **lienzo** pinta el estado: colores por potencial, contactos abiertos o cerrados, motor girando.
   Los avisos señalan en el dibujo los aparatos que los originan.

## Cómo funciona el motor (resumen)

- **Un aparato por designación:** los símbolos con el mismo nombre (por ejemplo, bobina y contactos de
  KM1) comparten aparato. Los contactos genéricos (`Contacto`) se enlazan al dueño por nombre.
- **Nodos y potenciales:** se unen bornes por cables y contactos cerrados. Cada nodo lleva una máscara de
  bits (L1, L2, L3, N, PE, +, −). Juntar potenciales distintos es un cortocircuito.
- **Tiempo propio:** reloj en milisegundos con cola de eventos. Contactores, temporizadores, bloques
  funcionales y contadores programan cambios futuros; `avanzar` los ejecuta en orden.
- **Motores y fallas:** fasores para trifásicos, sentido de giro, falta de fase; las protecciones
  disparan según el circuito (se prueba abrir cada una y actúa la más cercana a la falla).
- **Variables de ambiente:** temperatura, presión, vacío, nivel, luz y distancia; los sensores con
  consigna se accionan solos con histéresis.

El detalle de reglas y decisiones está en [`PLAN.md`](PLAN.md) (Modelo de simulación) y, bloque por
bloque, en `AGENTS.md`.

## El contrato motor ↔ interfaz

Los tipos de TypeScript **se generan desde Rust** con `tsify` al compilar con `wasm-pack`
(carpeta `app/src/motor-pkg/`, que no se versiona ni se edita a mano). Si cambia un tipo público
(`esquema.rs`, `simulacion.rs`), la interfaz no compila hasta adaptarse.

## Cómo se prueba

| Qué | Con qué | Dónde |
| --- | --- | --- |
| Motor | `cargo test` (incluye pruebas aleatorias) | `motor/tests/` |
| Lógica de la interfaz | Vitest (`npm test`) | `app/src/**/*.test.ts` |
| Formato y análisis | `cargo fmt`, `cargo clippy`, `npm run lint` | flujo de GitHub |
| Todo junto y publicación | GitHub Actions | `.github/workflows/` |

## Publicación

Cada push a `main` corre el flujo «Compilar y publicar»: formato, clippy, pruebas, compilación a
WebAssembly, lint, pruebas de la app, build y despliegue en GitHub Pages
(https://rodtree.github.io/Overa/). Si algo falla, no se publica.
