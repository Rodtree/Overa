# Preguntas frecuentes

Respuestas rápidas sobre cómo usar Overá. Si algo no está acá, abrí un [issue](https://github.com/Rodtree/Overa/issues).


### ¿Qué ejemplos hay en la página?
Tres circuitos para probar lo que simula el motor:
- **Arranque directo**: S1 arranca, 13-14 retiene, S0 para y se puede disparar el térmico.
- **Inversión de giro**: doble enclavamiento; para cambiar de sentido hay que parar con S0. Si quemás un solo fusible (F3, F4 o F5), el motor queda en falta de fase y a los 4 s dispara el relé térmico.
- **Estrella-triángulo**: arranca en estrella y a los 4 s pasa a triángulo.

Cada ejemplo trae debajo una ayuda con qué probar.

### ¿Para qué sirven la cámara lenta y el paso a paso?
La simulación corre en tiempo real, y la podés frenar para ver detalles:
- **Cámara lenta** (×0,1 y ×0,01): en la más lenta se ven los retardos de cada contactor (cierra a los 20 ms y abre a los 15 ms), por ejemplo cuando KM2 suelta antes de que cierre KM3 en el estrella-triángulo.
- **Paso a paso**: en Pausa aparece el botón "Siguiente cambio ▸", que avanza justo hasta el próximo cambio. Sirve para seguir la secuencia exacta de enclavamientos y temporizadores.

### ¿Cómo se accionan los pulsadores?
- **Pulsadores NA y NC**: hay que **mantenerlos apretados**, como en el tablero real. Al soltar vuelven a reposo.
- **Selectores y seta de emergencia**: se accionan con un clic y quedan en esa posición hasta el siguiente clic.

### ¿Qué pasa cuando dispara una protección?
- **Cortocircuito**: dispara sola la protección más cercana a la falla (fusible, termomagnética o guardamotor) y aparece un aviso. Lo que está aguas abajo queda sin tensión.
- **Falta de fase**: el motor no gira y zumba; a los 4 s dispara el relé térmico o el guardamotor que lo protege.
- **Sobrecarga**: se simula con el botón "Disparar" del relé térmico. Su contacto 95-96 abre (corta el mando) y el 97-98 cierra (enciende el piloto de falla).

### ¿Qué diferencia hay entre el diferencial y el diferencial termomagnético?
- El **diferencial** de 2 o 4 polos se puede disparar con la acción **Disparar** (simula la prueba de fuga) y rearmar a mano; no corta cortocircuitos. El **diferencial termomagnético** también dispara por sobrecorriente y cortocircuito.

### ¿Qué sensores hay y cómo elijo NA o NC?
- Hay final de carrera, presostato, vacuostato, detector inductivo, capacitivo o magnético, termostato y receptor de barrera fotoeléctrica. En **Propiedades > Contacto** elegís si su contacto es **NA** o **NC**; el emisor de barrera es una carga aparte.

### ¿Cómo funciona el conmutador de posiciones?
- Con dos contactos, alterna entre **I-0-II** y arranca en el centro; con tres, alterna **I-II-III** y arranca en I. El conmutador de cruce invierte las conexiones: en reposo une 1-3 y 2-4; accionado, 1-4 y 2-3.

### ¿Cómo agrego más contactos del mismo aparato?
- Usá el símbolo de **Contacto NA** o **Contacto NC** y poné la misma **Designación** que en el aparato. Así el contacto sigue el estado de su dueño; el dueño determina la numeración. Si no existe un aparato con esa designación, Overá muestra una advertencia y el contacto queda sin accionar.

### ¿Cómo uso el relé de falta de fase y el de secuencia de fase?
- Están en **Contactores y relés**. Cada uno vigila tres bornes, **L1, L2 y L3**, que se cablean a la red (o a la salida de una protección). El de **falta de fase** se activa con las tres fases presentes en cualquier orden y cae si falta una. El de **secuencia de fase** además exige el orden directo (L1-L2-L3 o su giro cíclico): con dos fases cruzadas no se activa. Sus contactos son los **Contacto NA** y **Contacto NC** con la misma designación (KF o KS), igual que en un relé común.

### ¿Cómo se rearma?
- **Fusible**: botón "Reponer".
- **Relé térmico, termomagnética y guardamotor**: botón "Rearmar".
- Si la falla sigue presente (por ejemplo, el cortocircuito), la protección vuelve a disparar en el acto.

### ¿Dónde encuentro la fuente de 24 Vcc?
- En la paleta del editor, en **Alimentación**. Tiene los bornes **+** y **−**.

### ¿Qué tensión nominal tienen bobinas y pilotos?
- En **Propiedades** podés elegir **220 Vca** o **24 Vcc**. Con menos tensión que la nominal, las bobinas no cierran y los pilotos no se encienden; con más, cierran o se encienden y aparece un aviso.

### ¿Qué pasa si hay un cortocircuito en continua?
- Juntar **+** con **−**, o conectar continua con alterna, produce un cortocircuito. Si ninguna protección lo corta, la simulación se detiene.

### ¿Cómo se numeran los contactos?
- Los NA empiezan en **13-14** y los NC en **11-12**, sin importar el orden en que los dibujes; otro NA usa **23-24** y otro NC, **21-22**. En temporizadores, los NC son **55-56** y los NA **67-68**. Para cambiar el número, editá **Número de contacto** en **Propiedades**.

### ¿Qué muestran las referencias bajo una bobina?
- Los polos y contactos NA/NC del mismo aparato que dibujaste en otros símbolos.

### ¿Qué colores puede tener la luz piloto?
- Rojo (**RD**), verde (**GN**), amarillo (**YE**), azul (**BU**) y blanco (**WH**). Elegí el color en **Propiedades**.

### ¿Cómo abro un ejemplo en el editor?
- En la pestaña **Ejemplos**, elegí **Abrir en el editor**. Lo que tenías dibujado vuelve con **Ctrl+Z**.

### ¿Qué representan I> y el símbolo térmico?
- **I>** representa el disparador magnético y el símbolo inferior, el disparador térmico (bimetal). El guardamotor también muestra el accionamiento manual.

### ¿Qué significa el color de cada cable?
- En la simulación: **L1** castaño, **L2** negro, **L3** rojo, **N** celeste y **PE** verde-amarillo. En continua, **+** es rojo con franja blanca y **−** azul oscuro. Si se juntan potenciales distintos, el cable se ve como un cortocircuito rojo punteado. La leyenda debajo del lienzo muestra solo los colores presentes.

### ¿Cómo acciono los aparatos tocando el dibujo mientras simulo?
- Los pulsadores NA y NC actúan mientras los mantenés apretados. La seta y el selector alternan con cada toque. El fusible y el relé térmico se disparan o se rearman; la termomagnética y el guardamotor alternan entre abierto y cerrado, y si están disparados se rearman.

### ¿Qué temporizadores hay y cómo se usan?
- Hay dos formas. **Con bobina**: se dibuja la bobina (a la conexión, a la desconexión, conexión-desconexión, pulso a la conexión, pulso a la desconexión, intermitente, estrella-triángulo, relé de impulsos o contador) y sus contactos temporizados (**55-56** NC y **67-68** NA) se agregan con los contactos genéricos de la misma designación. **Como bloque funcional**: una caja con el gráfico de tiempos, la entrada **E** a la izquierda y la salida **S** a la derecha; mientras está activo, S entrega la tensión que traía E. El contador tiene además la entrada **R** (reset).

### ¿Puedo ver cuánto falta para que un temporizador actúe?
- Sí: mientras simulás, cada temporizador muestra debajo cuánto lleva y el total (por ejemplo «1,25 s / 5 s») y, si está contando, cuánto falta.

### ¿Los tiempos aceptan milisegundos?
- Sí. En **Propiedades**, un número solo son segundos («1,5») y con sufijo son milisegundos («250 ms»). El máximo es 3600 s.

### ¿Cómo configuro la cuenta del contador?
- En **Propiedades > Cuenta (pulsos)** elegís un entero de **1 a 9999**; si no lo cambiás, cuenta 10. Suma una vez cada vez que su entrada recibe tensión: **A1-A2** en la versión con bobina o **E** en el bloque funcional. **R1-R2** o **R**, según el símbolo, lo pone en cero.

### ¿Cómo hago que un sensor responda a la temperatura, la presión u otra variable?
- Elegí el sensor y, en **Propiedades > Se acciona**, cambiá «Tocándolo (a mano)» por «Según temperatura» (o presión, vacío, nivel, luz, distancia). Definí la **consigna**, si se acciona al subir o al bajar y la **histéresis**. Mientras simulás, abrí **Sensores** en la barra de simulación y movés la variable con el deslizador. Un sensor configurado así no se acciona tocándolo. Las variables vuelven a su valor inicial al reiniciar la simulación.

### ¿Qué muestran las bobinas, el piloto y el motor?
- La bobina se resalta cuando está energizada y el piloto se ilumina con el color elegido. Cuando gira, el motor muestra el sentido, las rpm nominales de chapa y la conexión **Y** o **Δ**; si le falta una fase, muestra ese aviso. Las rpm de chapa se editan en **Propiedades**.

### ¿Por qué las rpm no cambian con la carga?
- El motor muestra las rpm nominales de chapa, pero todavía no modela cómo varían con la carga o el arranque. Eso queda para el bloque 12 (realismo, opcional).

### ¿Cómo descarto un cable a medio hacer?
- Usá **Esc**, **Supr**, **Borrar** o el botón **Descartar** del cartel.

### ¿Qué es un archivo `.ovc` y cómo lo guardo o abro?
- Es un esquema de Overá en formato JSON. En **Archivo > Guardar archivo** lo descargás; también podés usar **Ctrl+S**. Para abrirlo, elegí **Archivo > Abrir archivo** o usá **Ctrl+O**.

### ¿Dónde se guardan Mis esquemas?
- Quedan en el navegador de esa computadora. Si borrás los datos del sitio en el navegador, se pierden. Para llevarlos a otra compu, usá **Guardar archivo**.

### ¿Cómo comparto un esquema con un link?
- **Archivo > Copiar link para compartir** copia un link con el esquema comprimido. Al abrirlo, Overá carga ese esquema. Si el link supera los 8000 caracteres, algunas apps de mensajes pueden cortarlo; en ese caso, mandá el archivo `.ovc`.

### ¿Puedo exportar el dibujo?
- Sí: desde **Archivo**, exportalo como PDF A4, PNG o SVG vectorial.

### ¿Qué se importa de un archivo de CADe_SIMU (`.cad`)?
- Se convierten los elementos que Overá reconoce, como redes, motores, bobinas, contactores, protecciones, pulsadores, pilotos y algunos contactos. Los PLC, selectores, temporizadores y otros elementos no reconocidos se saltean con un aviso. Los cables se vuelven a trazar automáticamente; revisalos al abrir el archivo.

### ¿Qué pasa con los cables al mover componentes?
- Los cables afectados se reacomodan solos. Para correr uno en paralelo, elegilo con un toque y después arrastrá uno de sus tramos.

### ¿Cómo cambio el color de los componentes?
- Abrí **Color** y elegí si querés pintar los **Elegidos** o **Todos**. Volver al color predeterminado lo quita. El color es solo para el dibujo en pantalla: al exportar sale todo en negro.

### ¿Cómo uso Overá en el celular?
- Abrí la paleta o las propiedades desde la barra. Los paneles aparecen como hojas desde abajo: tocá el asa para cambiar entre tamaños o arrastrala para agrandar, achicar o cerrar. En **⋯** están Ejemplos, Color, tema y Ayuda. Para cablear, tocá un borne y después otro; **Cancelar** descarta el cable pendiente. Usá dos dedos para hacer zoom.

### ¿Dónde encuentro la ayuda y los atajos?
- En la compu, abrí **Ayuda y atajos** desde el riel derecho; en el celular, desde **⋯ > Ayuda y atajos**. Ahí están los pasos de uso y la lista de atajos.
