# Cómo quedó la interfaz (bloques 4 y 5)

Lienzo, símbolos y propiedades. Movido desde `AGENTS.md`.

- `Componente.simbolo` (id del catálogo) y `Componente.bornes` (bornes que muestra). El motor los ignora.
- `app/src/editor/`: `simbolos.ts` (catálogo, geometría en cuadros de 20 px, `COLORES` de piloto), `estado.ts`
  (funciones puras: agregar, mover, rotar, borrar, renombrar, renumerar, cablear, referencias; pruebas en
  `estado.test.ts`), `Dibujo.tsx` (trazos IEC de cada símbolo), `Lienzo.tsx` (SVG: zoom, desplazar, arrastrar,
  cablear), `Paleta.tsx`, `Propiedades.tsx`, `seleccion.ts`, `Editor.tsx` (deshacer/rehacer, atajos, borrador en
  localStorage `overa.borrador`, botón Simular, prop `abrir={ esquema, n }` para abrir un ejemplo).
- Contactos: toman la designación del último aparato de su tipo. NA siempre 13-14 y NC siempre 11-12 sin importar
  el orden; si el aparato ya tiene uno de ese tipo, siguen 23-24 / 21-22 (sin números libres, va a un aparato
  nuevo). Temporizados 55-56 y 67-68. Al renombrar un contacto se renumera y los cables lo siguen.
- Cables: `Cable.puntos` (quiebres, el motor los ignora). Tocar el fondo al cablear deja un quiebre; terminar sobre
  un cable o hacerle doble clic pone una unión (`tipo: borne`, `simbolo: union`, borne "1", designación X1, X2…).
  Dos cables que se cruzan sin unión no se conectan.
- Selección: Shift+clic, rectángulo, Ctrl+A; mover, rotar, borrar, copiar/pegar/duplicar en grupo.
- Bobinas y pilotos: `parametros.tensionNominal` (220 Vca por defecto o 24 Vcc); pilotos con `parametros.color`.
  Referencias cruzadas debajo de cada bobina. Termomagnética y guardamotor con disparadores I> y térmico.
- `app/src/PanelSimulacion.tsx`: panel de mando (lo usan el editor y la pestaña Ejemplos).
- Ejemplos (`app/src/ejemplos/`): con dibujo completo. Las pruebas del motor los usan por nombre; en
  arranque-directo se conservan los ids w1, w3, w4, w6, w8, c4 y c6. Si se edita un ejemplo, corré `cargo test`.
