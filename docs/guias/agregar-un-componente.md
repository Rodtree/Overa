# Cómo agregar un componente nuevo

Un componente toca el motor (Rust) y la interfaz (TypeScript). Se hace de adentro hacia afuera y **un
componente o grupo chico por vez**: primero el comportamiento con su prueba, después el dibujo.

## 1. Motor (`motor/`)

1. **Tipo:** sumá la variante en `TipoComponente` (`motor/src/esquema.rs`). Si necesita parámetros
   nuevos (tiempos, consigna, cuenta…), agregalos a `Parametros` como `Option<…>` con
   `#[tsify(optional)]` y actualizá `es_vacio`.
2. **Bornes:** en `motor/src/bornes.rs`, función `validez`, definí qué bornes acepta (nombres según
   IEC 60947: auxiliares 13-14 / 11-12, temporizados 55-56 / 67-68, polos 1-2, 3-4, 5-6, térmico 95-96 /
   97-98).
3. **Comportamiento:** en `motor/src/simulacion.rs`, cómo se energiza, qué conduce y qué eventos
   programa (`programar`). Copiá el patrón del tipo más parecido (por ejemplo, `Sensor`, `Contador`).
4. **Estado visible:** si la interfaz necesita ver algo nuevo, agregalo a `EstadoDispositivo`.
5. **Mensajes:** advertencias y errores se escriben en el motor, en castellano claro.
6. **Prueba:** un archivo en `motor/tests/` (o más casos en uno existente) que cubra reposo,
   accionamiento, casos de borde y la falla que corresponda. **Sin prueba no se da por terminado.**

```bash
cargo fmt && cargo clippy --all-targets -- -D warnings && cargo test
```

## 2. Interfaz (`app/src/editor/`)

1. **Símbolo:** en `simbolos.ts` agregá la entrada del catálogo (`DefSimbolo`: `id`, `rotulo`,
   `categoria`, `tipo`, `prefijo`, `forma`, `bornes` y `posiciones` en cuadros de 20 px). Si es una
   forma nueva, sumala al tipo `Forma`.
2. **Dibujo:** en `Dibujo.tsx`, los trazos de la forma. Se dibuja con convenciones IEC 60617 propias:
   **no se copian íconos ni símbolos de CADe_SIMU ni de otros programas.**
3. **Propiedades:** si tiene parámetros, el campo va en `Propiedades.tsx` (con su validación).
4. **Accionar:** si se acciona tocándolo, `accionAlTocar` en `vivo.ts`.
5. **Designación y numeración:** el prefijo y la numeración de contactos están en `estado.ts`
   (`numerarContacto`, `estiloDeAparato`).
6. **Pruebas:** `estado.test.ts` y `vivo.test.ts` cubren catálogo y accionamiento.

```bash
cd app && npm run lint && npm test
```

## 3. Cierre

1. Actualizá **Progreso / Paso actual** en `AGENTS.md` y, si cambió el alcance, `docs/PLAN.md`.
2. Subí a `main` (Claude) o a una rama `gpt/<tarea>` (Codex) y mirá que el flujo de GitHub quede en verde.
3. Rodrigo prueba el componente en la página publicada y lo confirma.
4. Después corre la [rutina de cierre](rutina-de-cierre.md).
