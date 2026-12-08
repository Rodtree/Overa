# Plan — Overá para escritorio

Documento de planificación; todavía no inicia la implementación. El código actual y las decisiones que Rodrigo confirme tienen prioridad sobre este plan.

## Objetivo

Ofrecer Overá como una aplicación instalable, empezando por Windows y dejando preparado el camino a macOS y Linux. La versión web debe seguir funcionando y publicándose como hasta ahora.

## Enfoque propuesto

- Usar Tauri 2 como capa de escritorio y conservar React, TypeScript, Vite, el lienzo SVG y el motor Rust compilado a WebAssembly.
- Mantener una sola interfaz y un mismo esquema de circuito para web y escritorio. Agregar la capa Tauri de forma aditiva; no migrar el editor a GPUI ni reescribir el motor.
- Conservar el flujo web actual como destino separado. Tauri puede servir una compilación estática con HTML, CSS, JavaScript y WASM; su guía recomienda Vite para SPAs como React.
- La app de escritorio debe poder usarse sin conexión a un servicio de Overá: simulación, archivos y ejemplos quedan locales. No agregar cuentas ni nube como requisito.
- No dar por sentada una función nativa hasta implementarla y probarla. Por ejemplo, asociaciones de archivos, actualizaciones automáticas y guardado nativo son decisiones para etapas posteriores.

## Etapas

### 0. Prueba de viabilidad

- Añadir un prototipo Tauri 2 aislado a una rama, apuntando a la compilación de Vite existente; mantener intacta la publicación web.
- Confirmar que carga el motor WASM y los ejemplos, y que el lienzo SVG y la simulación funcionan.
- Probar abrir/guardar `.ovc`, importar `.cad`, deshacer/rehacer y exportar SVG, PNG y PDF desde la ventana de escritorio.
- Registrar fallas y diferencias del WebView antes de sumar integración nativa. No empezar las etapas siguientes si hay problemas que cambien resultados del simulador.

### 1. Primera versión instalable para Windows

- Definir nombre, identificador de paquete, iconos, versión mínima de Windows y formato de instalador.
- Añadir comandos/scripts de desarrollo y compilación de escritorio, separados de `npm run dev` y `npm run build` web.
- Construir un instalador para Windows y probar instalación limpia, primer inicio, actualización manual, desinstalación y datos de usuario.
- Validar WebView2 y el funcionamiento del WASM tanto en una máquina de desarrollo como en una instalación limpia.

### 2. Integración de escritorio

- Evaluar diálogos nativos para abrir `.ovc` y `.cad` y guardar `.ovc`; conservar los mismos validadores/importadores existentes.
- Definir cómo se migran o mantienen los datos de “Mis esquemas” guardados hoy en el navegador. No borrar ni mover datos automáticamente.
- Evaluar asociación de `.ovc` con Overá, abrir desde el explorador y arrastrar archivos a la ventana.
- Revisar capacidades/permisos de Tauri: otorgar solo acceso a los archivos elegidos por el usuario. Evitar permisos amplios de sistema de archivos o shell.
- Decidir después si hacen falta actualizaciones automáticas, registro de errores o enlaces profundos; no son requisitos del MVP.

### 3. Robustez y publicación de Windows

- Automatizar compilación de prueba en GitHub Actions y publicación de instaladores en GitHub Releases al crear una versión etiquetada.
- Mantener la publicación de GitHub Pages independiente para que una falla del empaquetado no interrumpa la web.
- Adjuntar notas de versión, arquitectura compatible y hashes de los instaladores. Documentar claramente requisitos y pasos de instalación.
- Probar circuitos de referencia, simulación con el mismo resultado que la web, tema claro/oscuro, guardado, archivos grandes, exportaciones y recuperación ante archivo dañado.
- Revisar accesibilidad por teclado, escalado de pantalla, pantallas de alta densidad y comportamiento al cerrar la ventana.

### 4. macOS y Linux

- macOS: compilar y probar en un equipo/runner macOS; decidir arquitecturas soportadas y preparar firma/notarización antes de distribuir descargas públicas.
- Linux: comenzar con una distribución de referencia y uno o dos formatos de paquete, no con todos. Documentar las dependencias de WebKitGTK y probar en instalaciones limpias.
- Probar explícitamente SVG, exportaciones, tipografías, atajos, selección/arrastre, almacenamiento y WASM en las WebViews de cada sistema.
- Publicar cada plataforma solo cuando tenga artefactos reproducibles, compatibilidad declarada y pasos de instalación comprobados.

## Pruebas de aceptación

- La versión web sigue compilando y desplegándose sin necesitar Tauri.
- En escritorio se puede cargar un ejemplo, editarlo, simularlo, guardar y reabrir un `.ovc`, importar un `.cad` admitido y exportar a PDF, PNG y SVG.
- Al cerrar y volver a abrir, los circuitos guardados y preferencias se comportan según la decisión documentada.
- Los casos eléctricos cubiertos por `cargo test` mantienen los mismos resultados; las pruebas de interfaz existentes pasan.
- Cada versión publicada identifica sistema operativo, arquitectura, formato, requisitos y cambios. Los enlaces de descarga apuntan a esos artefactos versionados.

## Riesgos y decisiones pendientes

| Tema | Tratamiento propuesto |
| --- | --- |
| Diferencias entre WebView2, WKWebView y WebKitGTK | Probar dibujo SVG, tipografías, WASM y exportaciones por sistema desde la prueba de viabilidad. |
| Archivos y almacenamiento | Empezar conservando el comportamiento web; introducir APIs nativas de forma explícita y con permisos mínimos. |
| Tamaño y consumo | Medir Overá en equipos comparables; no prometer cifras basadas en otras aplicaciones. |
| Firma, notarización y distribución | Definir responsables, credenciales y costo antes de anunciar una descarga de macOS. |
| Fragmentación Linux | Elegir formatos según las distribuciones que realmente usen estudiantes y docentes. |
| Alcance | Windows primero; no agregar sincronización, cuentas, nube, autoupdater ni nuevas funciones eléctricas como requisito de la primera versión. |

## Material de estudio

- [Guía de Tauri para frontends](https://tauri.app/start/frontend/): Tauri sirve un frontend estático con JS/CSS/HTML y puede incluir WASM; recomienda Vite para SPAs React.
- [Hoppscotch Desktop](https://docs.hoppscotch.io/documentation/clients/desktop/overview) y su [paquete de escritorio](https://github.com/hoppscotch/hoppscotch/tree/main/packages/hoppscotch-desktop): caso real de cliente desktop Tauri construido sobre su cliente web. Sirve para estudiar cómo sumar una app de escritorio a un producto web existente y separar el paquete desktop; su interfaz es Vue, no es un ejemplo de lienzo SVG.
- [mdSilo](https://github.com/mdSilo/mdSilo-app) y sus [releases](https://github.com/mdSilo/mdSilo-app/releases): ejemplo real cercano al stack React/Vite/Tauri y de compartir interfaz entre web y escritorio. No encontré evidencia de que sea una migración posterior de una app web ya publicada, así que sirve para estudiar la convivencia de los dos destinos, no la historia de migración.
- [Plan de escritorio de Terraviz](https://github.com/zyra-project/terraviz/blob/main/docs/DESKTOP_APP_PLAN.md): buen ejemplo de cómo planear una capa Tauri aditiva, compartir el build de Vite y separar publicación web y escritorio. Es un plan, no evidencia de que todas sus decisiones o estimaciones sean aplicables a Overá.
- [Pake](https://github.com/tw93/Pake): app Tauri real para empaquetar páginas remotas. Sirve para estudiar ventanas, permisos y detalles de WebView; no cubre por sí sola el frontend local, motor WASM, archivos `.ovc` ni exportaciones de Overá.
- [WebViews por plataforma](https://v2.tauri.app/reference/webview-versions/) y [distribución de Tauri](https://v2.tauri.app/distribute/): consultar para confirmar requisitos al implementar, porque pueden cambiar.
