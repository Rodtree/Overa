# Overá — instrucciones para agentes

Este archivo lo leen los agentes de programación (Claude Code, ChatGPT y otros). `CLAUDE.md`
solo lo importa. Mantené acá el progreso y el paso actual: es lo que permite que cualquier agente
retome donde quedó el anterior.

## Qué es

Simulador web de circuitos de mando y potencia (tipo CADe_SIMU), norma IRAM 2010 / IEC 60617.
El dueño es Rodrigo, estudiante de la Tecnicatura Superior en Automatización y Robótica.
Plan completo: [`docs/PLAN.md`](docs/PLAN.md). Cómo se arma todo: [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md). Índice de documentos: [`docs/README.md`](docs/README.md). Página publicada: https://rodtree.github.io/Overa/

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
pruebas extra, preguntas frecuentes (`docs/FAQ.md`) y cacería de errores de solo lectura. Todo agente pega la
salida completa de `cargo test` / `npm test`; sin ella la tarea no se da por hecha. Claude revisa cada rama
antes de unirla. Detalle y plantilla del informe: [`docs/guias/rutina-de-cierre.md`](docs/guias/rutina-de-cierre.md).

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

Si el entorno no puede descargar el target de WebAssembly (pasa en la nube de Claude), probá el motor con
`cargo test` y la app con un `motor-pkg` de reemplazo: ver
[`docs/guias/probar-sin-wasm.md`](docs/guias/probar-sin-wasm.md). Borralo antes de hacer commit.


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
| 9. Sensores, polos, diferencial, conmutadores, contactos genéricos | Hecho y confirmado por Rodrigo (5 dic 2026). Rutina de cierre hecha por Codex y unida (7 dic 2026) |
| 10. Temporizadores, bloques funcionales, contador, tiempos en ms | Hecho y confirmado por Rodrigo (6 dic 2026). Rutina de cierre hecha por Codex y unida (7 dic 2026). Sensores con variables y consigna probados (8 dic) |
| 11. Potencia extra | En curso (8 dic 2026): hechos los relés de falta de fase y de secuencia de fase (motor, símbolos y pruebas); siguen Dahlander y transformador de mando |
| 12. Realismo (opcional) | Pendiente: procesos que cambian las variables solas (calefactor, bomba) |
| 13. Prueba con TP reales | Pendiente |
| Organización del proyecto | Hecha (8 dic 2026), salvo las capturas del README (Codex, rama `gpt/capturas-readme`) |
| Pantalla de inicio | Pendiente: la planifica ChatGPT |

### Paso actual (7 dic 2026)

- **Organización del proyecto hecha** (pedida por Rodrigo; GitHub configurado, orden interno revisado en `docs/informes/orden-interno.md`: no hace falta mover nada): mapa del repo y `docs/` ordenado, `ROADMAP.md`, `CHANGELOG.md`, README de vitrina, `AGENTS.md` corto con historial aparte y guías. Plan en `docs/PLAN.md` (Etapas propuestas). Ya hechos: `ROADMAP.md`, `CHANGELOG.md`, README de vitrina (sin capturas), `docs/FAQ.md`, automatización de GitHub (Dependabot, CodeQL, lint en el flujo), imagen de vista previa, `docs/` con subcarpetas, índice, `ARQUITECTURA.md`, guías e historial. Falta solo: capturas y GIF del README.
- **Sensores con variables y consigna:** probados por Rodrigo (8 dic 2026).
- **Hecho por Codex y unido a `main` (7 dic):** rutina de cierre de los bloques 9 y 10 (pruebas, FAQ, informes sin fallas en `docs/informes/`) y limpieza del CSS viejo.
- **Después:** bloque 11 (potencia extra: transformador de mando 220/24 V, relé de falta y secuencia de fase, motor Dahlander), 12 (realismo, opcional), 13 (prueba con TP reales). Pantalla de inicio: la planifica ChatGPT. PLC con Machine Expert: etapa 3.
- **Codex** puede trabajar en el repo y usa el navegador de Rodrigo con su cuenta: sirve para lo que pide la web (configuración de GitHub, capturas de la página publicada, pruebas a mano en el navegador). Va siempre en ramas `gpt/<tarea>`.

El detalle de cada bloque (decisiones, nombres de funciones, pruebas) está en [`docs/historial/`](docs/historial/):
[bloque 10](docs/historial/bloque-10.md), [bloque 9](docs/historial/bloque-9.md),
[interfaz nueva y bloques 6 a 8](docs/historial/interfaz-nueva-y-bloques-6-a-8.md),
[interfaz de los bloques 4 y 5](docs/historial/interfaz-bloques-4-y-5.md) y
[motor](docs/historial/motor-bloques-1-a-3.md).

## Convenciones de la interfaz

- Tailwind v4 **sin preflight** (`app/src/shell/shell.css`): capas `theme, legacy, base, components, utilities`.
  Todo `index.css` está dentro de `@layer legacy` (lo viejo pierde contra las utilidades). Los botones nuevos
  llevan la clase `rr` (reinicio solo para ellos).
- Tema por `data-tema` (siempre puesto en `main.tsx`); variante `dark:` = `[data-tema='oscuro'] *`. Cada regla de modo
  oscuro de `index.css` está dos veces: en `@media (prefers-color-scheme: dark)` con `:root:not([data-tema='claro'])`
  y suelta con `:root[data-tema='oscuro']`.
- Dibujo del esquema en índigo/violeta; **lo exportado (SVG, PNG, PDF) sale en negro sobre blanco** (`aNegro` en `editor/exportar.ts`).
- Los archivos del repo van con fin de línea LF (`.gitattributes`): si una rama trae diffs enormes, es CRLF.
- Las propuestas de app de escritorio y de sitio de descargas están en `docs/planes/` (no implementadas).

## Licencia

**PolyForm Noncommercial 1.0.0** (decisión de Rodrigo, 6 dic 2026): gratis para uso no comercial; el uso comercial necesita
su permiso (mail de contacto en el README). Los aportes quedan bajo la misma licencia y Rodrigo puede relicenciarlos
(`CONTRIBUTING.md`). **No copies código ni íconos de terceros** (CADe_SIMU incluido) y avisale a Rodrigo antes de agregar
dependencias con licencia GPL/AGPL. Un cambio de licencia futuro solo vale para versiones nuevas.
