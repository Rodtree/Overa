# Informe de errores 2: interfaz nueva

Revisión de `Lienzo.tsx`, `PanelColor.tsx`, `PanelLateral.tsx` (incluida `HojaMovil`) y `BarraSuperior.tsx`.
No pude reproducir estos casos en un dispositivo táctil; quedan como **sin confirmar**. No encontré otros errores reproducibles en los archivos revisados.

## Sin confirmar: el zoom puede saltar al cambiar de tres dedos a dos

- **Gravedad:** baja.
- **Pasos (celular o pantalla táctil):** abrí un esquema en el editor y apoyá dos dedos sobre el lienzo para pellizcar y hacer zoom. Sin levantar esos dos, apoyá un tercer dedo. Después levantá uno de los dos dedos iniciales (dejá dos apoyados) y mové los dedos que quedan.
- **Esperado:** que el zoom continúe desde la posición actual sin un salto al cambiar el par de dedos, o que el gesto termine claramente.
- **Observado:** no lo confirmé en un dispositivo. Según el código, `pinza()` toma los dos primeros punteros y conserva la distancia y el centro iniciales; al levantar un dedo quedan dos punteros, por lo que no se limpia el arrastre ni se recalcula esa referencia. El siguiente movimiento puede aplicar el nuevo par contra la referencia vieja y producir un salto.
- **Origen probable:** `app/src/editor/Lienzo.tsx:113-137` y `app/src/editor/Lienzo.tsx:213-219`.

## Sin confirmar: una cancelación puede dejar activo el redimensionado del panel

- **Gravedad:** baja.
- **Pasos (PC o pantalla táctil en modo escritorio):** abrí un panel lateral, empezá a arrastrar su borde de redimensionado y provocá que el navegador cancele ese puntero (`pointercancel`). Luego mové el puntero sobre el borde sin mantener ningún botón.
- **Esperado:** que, cancelado el gesto, el ancho del panel deje de cambiar.
- **Observado:** no pude provocar ni reproducir la secuencia. El manejador del borde borra el arrastre en `pointerup`, pero no tiene manejador de `pointercancel`; si llega otro `pointermove` al borde, todavía podría usar el arrastre guardado y cambiar el ancho.
- **Origen probable:** `app/src/shell/PanelLateral.tsx:46-58`.

## Revisiones sin hallazgos reproducibles

- `Lienzo.tsx`: el umbral de arrastre distingue mouse (3 px) y otros punteros (10 px); el cableado táctil espera a levantar el dedo para confirmar el borne. La pinza termina al quedar menos de dos dedos. No encontré un fallo reproducible en esos flujos con uno o dos dedos.
- `PanelColor.tsx` y `HojaMovil`: sus gestos responden a `pointercancel` además de `pointerup`.
- `BarraSuperior.tsx`: el menú móvil ofrece las opciones conectadas desde el editor y cierra al elegir una; no encontré un fallo reproducible.

