# Revisión de organización interna

Revisé las referencias de `app/src/`, la estructura de `motor/tests/` y los índices de documentación en la rama `gpt/orden-interno`.

## Hallazgos

- No encontré archivos de `app/src/` sin uso confirmado. `App.tsx`, `VistaEjemplo.tsx`, `PanelSimulacion.tsx`, `motor.ts`, `tema.ts` y `useSimulacion.ts` participan en el arranque, la vista de ejemplos, el puente con WASM o la simulación.
- `motor/tests/` ya está organizado por tema y sus nombres describen el área que cubren.
- `app/src/editor/` contiene componentes React junto con módulos de lógica y pruebas al lado. Esa mezcla es visible, pero no encontré una agrupación que mejore claramente el mantenimiento sin aumentar la profundidad de imports.
- No vi una convención de nombres rota que justifique renombrar archivos.

## Propuesta

No mover ni renombrar archivos por ahora. Reubicar `PanelSimulacion.tsx` o `VistaEjemplo.tsx` en `shell/` o `editor/` depende de decidir qué capa debe ser dueña de la integración entre editor y simulación; no hay un criterio funcional que haga seguro elegirlo en esta tarea. También dejaría la lógica pura en `editor/` mientras siga perteneciendo al flujo del editor y tenga sus pruebas cerca.

La agrupación de lógica pura bajo una carpeta nueva queda como pregunta para Rodrigo: ¿preferís priorizar separar por tipo de archivo o mantener juntos los módulos que se prueban y usan como parte del editor?

Como no hay movimientos claros ni seguros, no cambié código ni actualicé los mapas de `docs/ARQUITECTURA.md`, `docs/README.md` o `AGENTS.md`.
