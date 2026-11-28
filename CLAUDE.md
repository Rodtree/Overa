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
| 1. Motor: red y mando | Hecho y confirmado por Rodrigo |
| 2. Motor: tiempo | Hecho y publicado; falta que Rodrigo lo pruebe |
| 3. Motor: potencia y fallas | Pendiente |
| 4–8. Interfaz, guardado, publicación | Pendiente |

### Paso actual

Bloque 2 publicado (motor + página con velocidades y paso a paso). Esperando confirmación de Rodrigo para empezar el bloque 3. Diseño del bloque 2:
- `Componente.parametros` (opcional): `retardoMs` (temporizadores), `vincula` (enclavamiento: 2 contactores).
- Reloj en ms + cola de eventos; contactores cierran a 20 ms y abren a 15 ms.
- Temporizadores: contactos temporizados x5-x6 NC y x7-x8 NA (o conmutado x5-x6/x5-x8).
- Enclavamiento mecánico: un contactor no cierra si su vinculado está cerrado.
- Oscilación: más de 10 conmutaciones en 500 ms de un aparato → falla.
- API: `avanzar(ms)`; estado incluye `tiempoMs`, `progreso` de temporizadores y `bloqueado`.
