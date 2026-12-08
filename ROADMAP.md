# Hoja de ruta

Overá avanza de a **un bloque por vez**: cada uno se sube a `main`, GitHub lo prueba y publica, y el autor
lo prueba en la [página](https://rodtree.github.io/Overa/) antes de pasar al siguiente. El detalle técnico y
las decisiones de cada bloque están en [`AGENTS.md`](AGENTS.md) y [`docs/historial/`](docs/historial/); el plan
completo, en [`docs/PLAN.md`](docs/PLAN.md). Última actualización: 7 de diciembre de 2026.

## Hecho

| Etapa | Qué incluye |
| --- | --- |
| **Etapa 1: núcleo** | Motor en Rust y página; red y mando; tiempo (retardos, temporizadores, enclavamientos); potencia y fallas (motores, sentido de giro, estrella-triángulo, protecciones); lienzo; símbolos y propiedades; simulación visual (colores por fase, motor animado, avisos); guardar y exportar (`.ovc`, link, PDF, PNG, SVG); publicación |
| **Bloque 9** | Sensores, polos de 1 a 4, diferencial y diferencial-termomagnética, conmutadores y contactos genéricos enlazados por nombre |
| **Bloque 10** | Temporizadores (a la conexión, a la desconexión, conexión-desconexión, pulsos, intermitente, estrella-triángulo, relé de impulsos), bloques funcionales con gráfico de tiempos, contador, cuenta de tiempo visible y tiempos en milisegundos |

## En curso

- **Sensores con ambiente:** temperatura, presión, vacío, nivel, luz y distancia con consigna e histéresis.
  Hecho y publicado; espera la prueba del autor.
- **Organización del proyecto:** documentación ordenada, hoja de ruta, README de vitrina y guías.

- **Bloque 11, potencia extra:** hechos los relés de falta de fase y de secuencia de fase; siguen el motor Dahlander y el transformador de mando.

## Próximo

| Bloque | Qué incluye |
| --- | --- |
| **11. Potencia extra** | Motor de dos velocidades (Dahlander) y transformador de mando 220/24 V; después resistencias, autotransformador y rotor bobinado |
| **12. Realismo (opcional)** | Procesos que mueven las variables solos (un calefactor que sube la temperatura, una bomba que llena un tanque) |
| **13. Prueba con trabajos prácticos reales** | Armar TP completos de la cursada y corregir lo que falte |

## Ideas y propuestas

- **Pantalla de inicio:** proyectos recientes, abrir rápido, tutoriales guiados (se está planificando).
- **Etapa 3:** PLC con Ladder (la cursada usa Machine Expert de Schneider), electroneumática y Arduino.
- **Grafcet** y actuadores neumáticos.
- **App de escritorio** con Tauri y **sitio de descargas**: ver [`docs/planes/`](docs/planes/).
- Más tipos de importación de `.cad` de CADe_SIMU (sensores, diferencial, conmutadores).
- Comparar los símbolos con la hoja de símbolos de la cátedra.
- Capturas y GIF para el README.

Las ideas nuevas se anotan en **Pendientes anotados** de [`docs/PLAN.md`](docs/PLAN.md). Para proponer algo,
abrí un [issue](https://github.com/Rodtree/Overa/issues/new/choose).
