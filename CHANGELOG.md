# Cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Overá todavía no tiene
versiones numeradas: los cambios se agrupan por fecha de publicación en la
[página](https://rodtree.github.io/Overa/).

## 8 de diciembre de 2026

### Agregado
- **Relé de falta de fase** y **relé de secuencia de fase** (bornes L1, L2, L3 y contactos auxiliares).

## 6 de diciembre de 2026

### Agregado
- **Sensores con ambiente:** variables globales de la simulación (temperatura, presión, vacío, nivel, luz y
  distancia) y sensores que se accionan solos al llegar a su consigna, con histéresis y sentido. Solapa
  **Sensores** en la barra de simulación, con barras en degradado propio de cada magnitud.
- **Cuenta de tiempo** visible en temporizadores y bloques funcionales (lo que lleva, el total y lo que falta).
- **Tiempos en milisegundos** en los campos de tiempo (`250 ms`, `1,5 s`).
- **Licencia** PolyForm Noncommercial 1.0.0, `CONTRIBUTING`, `CODE_OF_CONDUCT`, `SECURITY`, `CITATION.cff` y
  plantillas de issues y pull requests.
- **Automatización:** Dependabot, análisis CodeQL, lint en el flujo y `CODEOWNERS`.
- **Documentación:** `docs/` ordenado, arquitectura, guías, preguntas frecuentes, hoja de ruta y este registro.

### Cambiado
- Un sensor configurado según una variable ya no se acciona tocándolo.
- El flujo de GitHub usa un grupo de concurrencia por rama y permisos mínimos.

## 5 de diciembre de 2026

### Agregado
- **Temporizadores nuevos:** conexión-desconexión, pulso a la conexión, pulso a la desconexión, intermitente,
  estrella-triángulo, relé de impulsos y contador, con bobina.
- **Bloques funcionales** con gráfico de tiempos (entrada E y salida S; el contador suma el reset R).

## 4 de diciembre de 2026

### Agregado
- **Sensores** de contacto seco: final de carrera, presostato, vacuostato, detectores inductivo, capacitivo y
  magnético, termostato y barrera fotoeléctrica, cada uno NA o NC.
- **Polos** de 1, 2 y 4 para termomagnética, fusible y contactor; **interruptor diferencial** y
  **diferencial-termomagnético**; **conmutadores** de posiciones y de cruce.
- **Contactos genéricos** enlazados por nombre al aparato dueño (NA y NC de 1 a 4 polos).

## Hasta el 2 de diciembre de 2026

### Agregado
- Motor de simulación en Rust: red y mando, tiempo propio en milisegundos, motores trifásicos y monofásicos,
  sentido de giro, estrella-triángulo, falta de fase, cortocircuitos y protecciones.
- Editor: lienzo con zoom y grilla, símbolos IEC, propiedades, cables que se acomodan solos, selección múltiple,
  deshacer y rehacer, referencias cruzadas.
- Simulación visual: colores por conductor (AEA 90364), motor animado, avisos que señalan el dibujo,
  cámara lenta y paso a paso.
- Guardar y compartir: archivos `.ovc`, Mis esquemas, link para compartir, exportar PDF, PNG y SVG,
  importar `.cad` de CADe_SIMU.
- Interfaz nueva para compu y celular, tema claro y oscuro, color de dibujo por componente.
- Publicación automática en GitHub Pages.
