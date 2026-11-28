# Overá — notas para Claude

Simulador web de mando y potencia (tipo CADe_SIMU). Plan completo:
https://claude.ai/artifact/7F4Ek2GjsozDwYhWVcZ8Rf

## Cómo se trabaja

- Un bloque por vez; Rodrigo confirma cada bloque probándolo en https://rodtree.github.io/Overa/
- Todo se sube a `main`; GitHub Actions prueba, compila a WebAssembly y publica.
- En el entorno de Claude no se puede compilar a WebAssembly: se prueba con
  `cargo test` y la app con un motor de reemplazo temporal (ver historial).
- Commits chicos y frecuentes, y actualizar **Progreso** abajo en cada paso:
  la sesión puede cortarse por falta de tokens a mitad de un bloque.
- Al retomar después de un corte: leer **Progreso**, decirle a Rodrigo dónde
  quedó y preguntar si seguir (salvo que él ya haya dicho "proseguí").

## Progreso

| Bloque | Estado |
| --- | --- |
| 0. Esqueleto | Hecho y confirmado por Rodrigo |
| 1. Motor: red y mando | Hecho y publicado; falta que Rodrigo lo pruebe |
| 2. Motor: tiempo | Pendiente |
| 3. Motor: potencia y fallas | Pendiente |
| 4–8. Interfaz, guardado, publicación | Pendiente |

### Paso actual

Esperando confirmación del bloque 1. Siguiente: bloque 2 (reloj propio,
retardos de contactores, temporizadores KT, enclavamiento mecánico).
