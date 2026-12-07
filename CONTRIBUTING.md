# Cómo colaborar con Overá

¡Gracias por querer ayudar! Overá es un proyecto de estudiante y avanza de a un bloque por vez
(mirá **Progreso** en [`AGENTS.md`](AGENTS.md)).

## Antes de empezar

1. Abrí un **issue** contando qué querés hacer o qué error encontraste, con los pasos para reproducirlo.
   Así evitamos trabajo duplicado o fuera del bloque actual.
2. Probá el cambio en tu compu: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`,
   `cargo test` y, en `app/`, `npm run lint` y `npm test`.
3. Todo comportamiento eléctrico nuevo lleva su prueba en `motor/tests/`.
4. Código, comentarios, mensajes y commits en castellano rioplatense.

## Pull requests

- Una rama por tarea y un pull request chico y enfocado hacia `main`.
- Contá qué cambia y cómo lo probaste.

## Licencia de tus aportes

Overá se publica bajo [PolyForm Noncommercial 1.0.0](LICENSE). Al enviar un aporte aceptás que:

- queda bajo esa misma licencia, y
- le otorgás a Rodrigo Maximiliano Galarza el derecho de usarlo, modificarlo y **relicenciarlo**
  (por ejemplo, en licencias comerciales), manteniendo tu nombre en el historial de Git.

Si no estás de acuerdo con esto, mejor abrí un issue con la idea en lugar de un pull request.

## Símbolos e íconos

No copies íconos, símbolos ni código de CADe_SIMU ni de otros programas con licencia propia:
dibujalos según IEC 60617 / IRAM 2010.
