# Cacería de errores del bloque 7

Revisión de `archivo.ts`, `MenuArchivo.tsx`, `exportar.ts`, `rutear.ts`, `cadesimu.ts`, `Lienzo.tsx` y `useSimulacion.ts`, sobre `main` actualizado. No se modificó código.

## Hallazgos

No confirmé errores reproducibles en la apertura de `.ovc`/`.cad`, los links para compartir, las exportaciones, el ruteo, la selección y el arrastre de cables, ni el ciclo de vida de la simulación. En particular, el arrastre usa captura del puntero y atiende `pointerup`/`pointercancel`; al cambiar de pestaña la simulación cancela su animación y la retoma sin recuperar el tiempo oculto.

### Baja — No confirmado: posible trabajo de animación innecesario al pausar

- **Pasos para intentar reproducir (PC):** abrí un ejemplo en el editor, entrá en **Simular**, elegí **Pausa** y dejalo así durante unos segundos. En las herramientas de desarrollo del navegador, grabá el perfil de rendimiento mientras está pausado y buscá callbacks de animación repetidos. En celular, se puede hacer el mismo recorrido si el navegador ofrece un perfilador; no lo verifiqué.
- **Esperado:** si pausar debe detener también el trabajo de animación, no deberían repetirse callbacks mientras el estado y el reloj permanecen quietos.
- **Qué pude verificar:** el botón pone la velocidad en `0` (`PanelSimulacion.tsx:4-9, 42-47`); el callback no avanza el tiempo con esa velocidad, pero vuelve a solicitar otro cuadro (`useSimulacion.ts:102-116`). No medí el perfil en un navegador, así que no confirmé impacto de rendimiento ni lo presento como error confirmado.
- **Origen probable:** `app/src/useSimulacion.ts:102-119`.


