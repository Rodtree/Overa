# Plan — Sitio de Overá y descargas

Documento de planificación; no implica que la app de escritorio ya exista ni que haya instaladores publicados. La página publicada actual sigue siendo la versión web del editor.

## Objetivo

Crear una página clara para estudiantes y docentes que explique qué es Overá, permita abrir la versión web y, cuando estén listas, descargar las versiones de escritorio correctas. La idea inicial es construir la página visualmente con Lovable y usar GitHub Releases como fuente de los instaladores.

## Organización propuesta

- Mantener el editor/simulador y la página informativa como productos relacionados, pero con despliegues independientes. Esto evita que un cambio de presentación o descargas interrumpa el editor.
- Evaluar un proyecto/repositorio separado para el sitio de Lovable. Confirmar cómo se sincroniza el código con GitHub antes de elegir dónde alojarlo; no acoplarlo al build del editor sin necesidad.
- Alojar los instaladores en GitHub Releases y enlazarlos desde la página. Lovable no debe fabricar ni ser la única copia de binarios.
- Enlazar siempre a versiones concretas/publicadas y al repositorio fuente. No mostrar botones de descarga para sistemas sin un paquete verificado.
- Mantener la versión web accesible aunque el usuario no quiera o no pueda instalar nada.

## Contenido de la página

1. **Inicio:** explicación breve de Overá como simulador educativo de circuitos de mando y potencia; capturas reales del editor; enlaces visibles a “Abrir Overá web” y a “Descargar” cuando haya versiones.
2. **Descargas:** una tarjeta por plataforma disponible. Indicar versión, sistema y versión mínima probada, arquitectura, formato, tamaño del archivo, requisitos (por ejemplo, WebView2 o WebKitGTK si corresponden), fecha y enlace directo a notas de la versión.
3. **Instalación:** pasos cortos y específicos por sistema; advertencias del sistema operativo y solución a problemas frecuentes solo si están verificadas.
4. **Qué incluye:** edición, simulación, ejemplos, guardado e importación/exportación según lo que realmente tenga la versión publicada. Aclarar los límites conocidos sin prometer funciones futuras.
5. **Ayuda y confianza:** preguntas frecuentes, enlace al código fuente, cómo reportar errores, privacidad/almacenamiento y versiones anteriores.

## Flujo de versiones y descargas

- Publicar instaladores con nombres estables y descriptivos en un GitHub Release por versión.
- Incluir notas de versión, sistemas y arquitecturas compatibles, hashes de verificación y, cuando estén configuradas, firmas de actualización/paquete.
- Hacer que el sitio enlace a esos artefactos. Para empezar, esos enlaces pueden actualizarse manualmente al publicar una versión.
- Automatizar la actualización de la lista de versiones solo después de estabilizar el formato de Releases; la página no debe apuntar a un artefacto de CI sin publicar.
- Si un sistema todavía no tiene build probado, mostrar “Próximamente” sin un enlace de instalación.

## Etapas

### A. Definición y diseño en Lovable

- Definir nombre, dominio, idioma (español rioplatense), identidad visual, capturas y llamadas a la acción.
- Diseñar primero celular y escritorio; mantener tipografía legible, contraste, navegación por teclado y carga rápida.
- Poner el editor web al mismo nivel que la descarga para que instalar no parezca obligatorio.

### B. Primera página pública

- Crear inicio, descargas, instalación, preguntas frecuentes y enlaces a la web/repo.
- Publicar inicialmente la versión web y explicar que las descargas se habilitarán cuando existan paquetes firmados y probados.
- Revisar textos, enlaces, imágenes, metadatos, accesibilidad y funcionamiento en tamaños de pantalla distintos.

### C. Activar descargas de Windows

- Cuando exista el instalador de Windows, agregar su versión, arquitectura, requisitos, instrucciones y notas de versión verificadas.
- Probar todos los enlaces desde una computadora y un celular; confirmar que el artefacto descargado coincide con el Release indicado.

### D. Agregar macOS y Linux

- Añadir cada sistema después de completar compilación, pruebas y publicación de su paquete.
- Indicar claramente arquitecturas y requisitos (incluidas dependencias del WebView cuando el usuario deba conocerlas).
- Actualizar pasos de instalación, solución de problemas y versiones compatibles.

## Ejemplo para estudiar

- [Página de descarga de ordi](https://ordi.one/download): separa la versión web de la app de escritorio, deja elegir por sistema, informa versiones y formatos, enlaza a GitHub Releases y describe el primer inicio. Tomar como referencia de organización; no copiar sus requisitos o capacidades a Overá.

## Criterios para darla por lista

- Un estudiante encuentra en pocos segundos cómo abrir el simulador web o bajar el instalador de su sistema.
- No hay botones rotos ni enlaces a versiones de prueba; cada paquete coincide con la versión y arquitectura que declara la página.
- En celular se leen y usan bien las instrucciones y los botones.
- No aparecen funciones, requisitos, precios, compatibilidad o avisos de seguridad que no estén comprobados.
- Los instaladores se sirven desde Releases/versiones verificables; el sitio informativo puede actualizarse sin tocar el simulador.

## Decisiones pendientes

- Nombre/dominio final del sitio y si Lovable sincroniza el proyecto a un repo separado.
- Si se mantiene GitHub Pages o se usa otro alojamiento para la página informativa.
- Qué sistemas y arquitecturas se soportan en cada lanzamiento.
- Cómo se actualiza el listado de versiones: manual al principio; integración automática más adelante si reduce errores.
- Qué política de privacidad y analítica, si alguna, se necesita. No agregar seguimiento hasta decidirlo.
