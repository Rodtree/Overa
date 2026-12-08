# Plan — Overá, simulador eléctrico web

Copia del plan original (documento de Claude del 27/11/2026), actualizada con lo que se decidió
durante la construcción. Si algo de acá choca con el código, manda el código y este archivo se corrige.

## Objetivo y alcance

Un simulador web de circuitos de mando y potencia, bajo norma IRAM 2010 / IEC 60617, que corre en el
navegador de PC o celular sin instalar nada. Apunta a estudiantes y docentes de tecnicaturas en
Automatización, Robótica y Electricidad.

No busca igualar el catálogo completo de CADe_SIMU, sino superarlo donde más falla:

- **Simulación confiable**: cada componente con pruebas automáticas, incluidos los dos bugs reportados
  de CADe_SIMU (95-96 que no conduce y estrella-triángulo que exige un puente falso).
- **Errores explicados**: ante un corto, se marca el camino exacto y actúa la protección que
  corresponde, en vez de frenar todo con un cartel.
- **Tiempo real**: los temporizadores no dependen de la velocidad de la computadora.
- **Cableado sin falsos contactos**: los cables se enganchan a los bornes y los bornes sueltos se ven.
- **Sin Windows ni clave**: abre con un link y se comparte con otro link.
- **Salidas útiles**: exportar a PDF, SVG y PNG, y lista de materiales.

**Queda afuera en esta etapa**: PLC (LOGO!, S7-1200), Ladder, Grafcet, electroneumática, Arduino,
domótica y vistas 2D/3D pictóricas. El motor se diseña para poder sumarlos después sin reescribirlo.

## Arquitectura

El motor de simulación y la interfaz son dos piezas separadas que se comunican por un contrato fijo.

```
┌──────────────────────────────┐   esquema + acciones    ┌───────────────────────────────┐
│ Interfaz (TypeScript/React)  │ ──────────────────────▶ │ Motor (Rust → WebAssembly)    │
│ dibuja, recibe clics         │ ◀────────────────────── │ decide todo lo eléctrico      │
└──────────────────────────────┘  estado, fallas, avisos └───────────────────────────────┘
```

La interfaz manda el esquema y cada acción del usuario. El motor devuelve el estado de cada nodo,
aparato y contacto, más las fallas. Si la interfaz se hace en Lovable, Lovable nunca toca el motor.
Una futura versión de escritorio reutilizaría el mismo motor sin cambios. La propuesta de Tauri y el
sitio informativo/descargas están desglosados en [`planes/APP-ESCRITORIO.md`](planes/APP-ESCRITORIO.md)
y [`planes/WEB-DESCARGAS.md`](planes/WEB-DESCARGAS.md); son planes, no trabajo implementado.

## Stack y librerías

Pocas dependencias, maduras, cada una elegida por un motivo concreto.

| Capa | Herramienta | Para qué |
| --- | --- | --- |
| Motor | Rust → WebAssembly | El compilador obliga a cubrir todos los estados de cada componente |
| Motor | wasm-bindgen | Puente estándar entre Rust y el navegador |
| Motor | serde + tsify | Genera los tipos de TypeScript desde Rust; si el motor cambia, la interfaz no compila hasta adaptarse |
| Motor | proptest | Miles de circuitos aleatorios para verificar reglas que nunca deben romperse |
| Motor | insta (previsto) | Guardar la secuencia de eventos de cada circuito de referencia y avisar si cambia |
| Interfaz | Vite + React + TypeScript | Base de la app |
| Interfaz | Tailwind + shadcn/ui (previsto) | Botones, menús y paneles; mismo stack que Lovable |
| Interfaz | SVG propio | Esquema con grilla, cables ortogonales y símbolos IEC nítidos a cualquier zoom |
| Interfaz | Zustand + zundo (previsto) | Estado de la app y deshacer/rehacer |
| Interfaz | idb-keyval (previsto) | Guardar esquemas en el navegador |
| Interfaz | lz-string (previsto) | Comprimir un esquema dentro de un link para compartirlo sin servidor |
| Pruebas | cargo test, Vitest, Playwright | Motor, lógica de interfaz y clics reales en el navegador |

No se usan librerías de diagramas tipo React Flow (pensadas para nodos y flechas, no esquemas
eléctricos) ni un solver analógico tipo SPICE (ver Modelo de simulación).

## Modelo de simulación

El motor simula a nivel lógico con tiempos reales: qué potencial hay en cada punto, qué aparatos están
energizados y cuándo conmuta cada contacto. No calcula corrientes en amperes. Así es rápido,
predecible y muestra lo que se evalúa en la cursada.

1. **Red de conexiones.** Cada cable une dos bornes. Los bornes unidos por cables forman un *nodo*.
   Los contactos y pulsadores no son cables: son interruptores entre dos bornes que, cerrados, juntan
   sus nodos. En cada paso el motor recalcula qué nodos quedan unidos. Los símbolos con la misma
   designación (por ejemplo, la bobina y los contactos de KM1) son el mismo aparato y comparten bornes.
2. **Potenciales.** Cada nodo sabe qué fuentes le llegan: L1, L2, L3, N, PE (más adelante +24 V y
   0 V). Una carga (bobina, lámpara, devanado) se energiza cuando sus dos bornes ven potenciales
   distintos que forman una tensión válida: fase-neutro 220 V o fase-fase 380 V. Si la tensión no
   coincide con la nominal de la bobina, hay advertencia (bobina de 220 V conectada a 380 V).
3. **Tiempo.** El reloj de simulación es propio, en milisegundos, separado del dibujo en pantalla.
   Cada evento (pulsar, energizar bobina, vencer un temporizador) se agenda en una cola. Los
   contactores cierran a los 20 ms y abren a los 15 ms, y por eso se ven carreras reales, como un
   enclavamiento mal hecho que rebota. Velocidades: normal, cámara lenta, pausa y paso a paso.
4. **Estabilidad.** En cada instante el motor reevalúa hasta que nada cambia. Si un circuito no se
   estabiliza (una bobina que se corta con su propio contacto NC), se detecta como *circuito
   oscilante* (más de 10 conmutaciones en 500 ms), se marca y no se cuelga la app.
5. **Potencia y motores.** En cada borne del motor se sabe qué fase llega. Con fasores se calcula la
   tensión de cada devanado; un centro de estrella flotante vale el promedio de los extremos opuestos.
   Con eso el motor deduce:
   - **Sentido de giro**, por la secuencia L1-L2-L3 (horario) o una invertida (antihorario).
   - **Conexión**: estrella si cada devanado ve 220 V; triángulo si ve 380 V. Se resuelve desde el
     cableado externo, sin atajos internos (el bug de CADe_SIMU).
   - **Falta de fase**: tensiones desequilibradas; el motor zumba y no gira, y el relé térmico (o el
     guardamotor) que lo protege dispara a los 4 s.
   - **Sin PE**: advertencia (pendiente).
6. **Fallas y protecciones.** Un cortocircuito es un nodo que junta dos fases distintas, o fase con N
   o PE, sin una carga en el medio. Si abrir un fusible, termomagnética o guardamotor elimina el corto,
   dispara el más cercano a la falla (el que deja más bornes con tensión) y queda disparado hasta
   rearmarlo. Si no hay ninguno, la simulación se detiene y se marca el camino en rojo.
7. **Enclavamiento mecánico.** Es una regla entre dos contactores vinculados, no un cable: si uno está
   cerrado, el otro no puede cerrar aunque su bobina tenga tensión.
8. **Contrato con la interfaz.** La interfaz le manda el esquema y las acciones (pulsar S1, disparar
   F1, avanzar tiempo). El motor devuelve el estado de cada nodo, aparato y contacto, más la lista de
   fallas y advertencias con mensajes en castellano. La interfaz solo dibuja: no decide nada eléctrico.

## Componentes por etapa

Designación clásica IEC 60750, la que se usa en la cursada y en CADe_SIMU. Bornes según IEC 60947:
en los contactos auxiliares, el segundo dígito 1-2 es NC y 3-4 es NA; en los temporizados, 5-6 NC y
7-8 NA.

### Etapa 1 — núcleo de mando y potencia (implementada en el motor)

| Componente | Designación | Bornes | Comportamiento clave |
| --- | --- | --- | --- |
| Alimentación trifásica y monofásica | — | L1 L2 L3 N PE / L N PE | 3×380/220 V 50 Hz, origen de todo esquema |
| Interruptor termomagnético / seccionador | Q | 1-2, 3-4, 5-6 | Se abre a mano; dispara ante corto en su camino |
| Fusible | F | 1-2 (y 3-4, 5-6 si es tripolar) | Se funde ante corto; se repone a mano |
| Guardamotor | Q | 1-2 a 5-6, aux 13-14 / 21-22 | Dispara por corto o falta de fase |
| Relé térmico | F | 1-2 a 5-6, 95-96, 97-98 | Dispara por sobrecarga manual o falta de fase; 95-96 abre, 97-98 cierra |
| Pulsador NA / NC | S | 13-14 / 11-12 | Contacto momentáneo mientras se mantiene apretado |
| Pulsador de emergencia (seta) | S | 11-12 | Queda retenido hasta desenclavarlo |
| Selector / interruptor con retención | S | 13-14 / 11-12 | Mantiene la posición |
| Contactor | KM | A1-A2, 1-2 a 5-6, 13-14, 21-22… | Polos y auxiliares, todos siguen a su bobina |
| Relé auxiliar | KA | A1-A2, auxiliares | Igual al contactor, sin polos de potencia |
| Temporizador a la conexión / desconexión | KT | A1-A2, 55-56 (NC), 67-68 (NA) | Tiempo configurable (`retardoMs`), progreso visible |
| Enclavamiento mecánico | — | sin bornes | Vincula dos contactores (`vincula`) |
| Luz piloto | H | X1-X2 | Color configurable |
| Motor trifásico 3 bornes | M | U1 V1 W1 PE | Sentido de giro, falta de fase |
| Motor trifásico 6 bornes | M | U1 V1 W1 U2 V2 W2 PE | Detecta estrella o triángulo |
| Motor monofásico | M | U1 U2 PE | Marcha y parada |
| Borne / punto de unión | X | — | Empalme visible de cables |

### Etapa 2 — sensores y extras

Fin de carrera, flotante, presostato, termostato, detector de presencia, relé de falta de fase,
bocina o sirena, transformador de mando 220/24 V, fuente de 24 V CC, contactos temporizados
adicionales y motor de dos velocidades (Dahlander).

### Etapa 2 — plan de bloques (borrador del 2 dic 2026, a validar con Rodrigo)

Misma regla que en la etapa 1: **un bloque por vez**, Rodrigo lo prueba en la página publicada y lo confirma antes
de empezar el siguiente. Cada componente nuevo toca siempre las mismas capas, y no se da por terminado sin todas:

1. Motor (`esquema.rs`, `bornes.rs`, `simulacion.rs`) con su prueba en `motor/tests/`.
2. Interfaz: símbolo IEC en `editor/simbolos.ts` y `Dibujo.tsx`, categoría de la paleta, propiedades (`Propiedades.tsx`), cómo se acciona al simular (`editor/vivo.ts`).
3. Un ejemplo nuevo en `app/src/ejemplos/` con su prueba en el motor.
4. Importación de `.cad` de CADe_SIMU (`editor/cadesimu.ts`, tabla `PIEZAS`) si hay muestras con ese componente.
5. Ayuda y preguntas frecuentes del README; después, la rutina de cierre de Codex.

| Bloque | Qué incluye | Esfuerzo | Cómo se da por hecho |
| --- | --- | --- | --- |
| 9. Sensores de contacto | Fin de carrera, flotante, presostato, termostato, detector de presencia (como contacto seco NA/NC), selector con contacto NC y bocina/sirena (carga igual que el piloto). Se accionan tocando el dibujo, como los pulsadores | Bajo: reutiliza la mecánica de pulsador/selector y de piloto | Un llenado de tanque con flotante y bomba, y un portón con finales de carrera |
| 10. Temporizadores ampliados | Conexión y desconexión combinado, intermitente (cíclico), a impulso, estrella-triángulo, y contactos instantáneos más retardados en el mismo aparato | Medio: nuevo modo en el temporizador, cola de eventos del motor | Arranque estrella-triángulo con un solo temporizador y una luz intermitente |
| 11. Potencia extra | Relé de falta de fase (con secuencia), motor de dos velocidades (Dahlander), transformador de mando 220/24 V con su secundario | Alto: potenciales nuevos, motor con dos conexiones, tensión del secundario | Dahlander con sus dos velocidades y un mando a 24 V desde el transformador |
| 12. Realismo (opcional) | Bobina que se quema con mucha sobretensión, fuentes de continua en serie y a PE, rpm con aceleración, corriente en los cables | Alto: el motor calcula tensión, no corriente | Se decide después del bloque 11, según lo que pida la cursada |
| 13. Prueba con TP reales | Rodrigo y un compañero arman un TP completo sin ayuda; se corrigen los faltantes | — | Es el criterio que quedó pendiente del bloque 8 |

**Inventario de CADe_SIMU V4.2 (confirmado con los nombres que trae el programa, 4 dic 2026)**: la lista sale de los textos de menús y botones del `.exe` que mandó Rodrigo (solo nombres, como un manual; no se copia código ni símbolos). Lo que dice «?» es una variante que aparece en los textos pero no se vio en las capturas.

| Barra de CADe_SIMU | Componentes (nombres del programa) | Overá hoy | Dónde va |
| --- | --- | --- | --- |
| Alimentaciones | Fase, neutro, PE, F+N, F+N+PE, trifásica con y sin N/PE, fuentes de continua, pila/batería | Parcial: red trifásica con N y PE, monofásica y 24 Vcc | Variantes sueltas: bajo, a pedido |
| Fusibles y seccionadores | Fusible I, IN, II, III, IIIN; fusible seccionable (mismas variantes) | Parcial: fusible hasta 3 polos | Bloque 9 hecho: fusibles de 1, 2, 3 y 4 polos (4 dic 2026); seccionable a evaluar |
| Automáticos, diferenciales, térmicos, disyuntores | Interruptor automático I, IN, II, III, IIIN; interruptor diferencial IN e IIIN; relé térmico; disyuntor I a IIIN; limitador de sobretensiones IN/IIIN; conmutador I-0-II, I-II-III y de cruce | Parcial: termomagnético, guardamotor y relé térmico | Bloque 9 hecho: termomagnéticas de 1 a 4 polos, diferencial 2 y 4 polos, conmutadores I-0-II, I-II-III y de cruce; limitador a evaluar |
| Contactores e interruptores | Contactor I, II, III, IIII; interruptor I a IIII | Parcial: contactor tripolar | Bloque 9 hecho: contactor de 1 a 4 polos; falta el interruptor manual de 1 a 4 polos |
| Motores | Monofásico, trifásico, trifásico Y-D, rotor bobinado (anillos), dos velocidades, Dahlander, trifásico como monofásico, freno, paso a paso unipolar y bipolar con sus controladores, motor neumático | Parcial: monofásico, trifásico 3 y 6 bornes | Bloque 11 (Dahlander, dos velocidades, rotor bobinado); freno y paso a paso a evaluar |
| Potencia | Transformador, rectificador, fuente de alimentación, motor de cc (imán permanente e independiente), resistencias I y III, autotransformador III, arrancador electrónico c.a., variadores de velocidad c.a. y c.c. (con su control) | No (solo fuente de 24 Vcc) | Bloque 11: transformador, resistencia y autotransformador; arrancador y variadores, a evaluar |
| Contactos | Contacto NA, NC, NA+NC y CON; contactos auxiliares del relé térmico; contactos temporizados a la conexión, a la desconexión y a la conexión-desconexión (cada uno NA, NC, NA+NC, CON) | Parcial: NA y NC; temporizados 55-56 y 67-68 | Bloque 10 |
| Accionamientos | Pulsador NA, NC, NA-NC, CON; pulsador seta (mismas cuatro); interruptor NA, NC, NA-NC, CON; final de carrera NA, NC, NA-NC, COM | Parcial: pulsadores NA/NC, seta, selector | Bloque 9 hecho: final de carrera NA y NC (4 dic 2026); las variantes NA-NC y CON, a pedido |
| Bobinas y señales | Bobina de contactor/relé, bobina biestable, bobina de electroválvula, temporizador a la conexión, a la desconexión y a la conexión-desconexión, relé intermitente, piloto de señalización (fijo e intermitente), bocina, sirena, timbre, zumbador, telerruptor (relé de pasos) | Parcial: bobina, temporizadores a la conexión y desconexión, piloto | Bloque 10 (temporizadores, intermitente); electroválvula, biestable y telerruptor a evaluar; sirena y zumbador, bajo costo |
| Detectores | Inductivo NA/NC, capacitivo NA/NC, magnético NA/NC, barrera fotoeléctrica (emisor y receptor NA/NC), presostato NA/NC, vacuostato NA/NC | Hecho (bloque 9): presostato, vacuostato y detectores como contacto seco | Falta el sensor de 3 hilos, para cuando se vea el PLC |
| Relés electrónicos | Relé de falta de fase, falta de fase + N, secuencia de fase, secuencia + N, falta y secuencia; relés de estado sólido SSR de cc y de ca; contactor de estado sólido y inversor de estado sólido; toma de corriente | No (la falta de fase la detecta el térmico) | Bloque 11 (falta y secuencia de fase); SSR a evaluar |
| Lógica y contadores | AND/OR/NAND/EXOR y compañía, flancos, asignar, módulo lógico, contador y contador ascendente-descendente, contador de 4 bits, divisor binario, generador y contador de pulsos, temporizador de pulso, interruptor horario, display BCD y de 7 segmentos, preselector, decodificador | No | Fuera de la etapa 2; interruptor horario y temporizador de pulso, a evaluar en el bloque 10 |
| Grafcet | Etapa, etapa inicial, macroetapa, transición, acción, divergencias y convergencias en Y y O, enlaces | No | Etapa 3 |
| PLC y Ladder | PLC S7-1200, CPU, entradas y salidas digitales, alimentación de E/S, intercambio PC_SIMU, Ladder (contactos, bobinas, flancos, «First Scan», temporizadores, contadores) | No: el importador los saltea con aviso | Etapa 3 (bloque propio) |
| Actuadores neumáticos | Simple y doble efecto, sin vástago (y magnético), de giro, pinza simple y doble efecto, ventosa, motor neumático (y reversible), actuador lineal eléctrico | No | Etapa 3 (electroneumática) |
| Conexiones | Borne cuadrado y redondo (2 y 3), conexión de entrada, cable de color, espesores 1 a 4, espejo y giro | Parcial: bornes, cables y rotación | Color de cable y grosor, opcionales |

**Lista completa (4 dic 2026):** se leyó la tabla de textos en español de CADe_SIMU V4.2 y salen 276 nombres de componentes (barras de alimentaciones, fusibles, automáticos, contactores, motores, potencia, accionamientos, contactos, bobinas, detectores, relés electrónicos, lógica, Grafcet, PLC, neumática y librerías 2D/3D). Overá cubre hoy 77. El termostato NA/NC y la barrera fotoeléctrica (receptor y emisor), que la tabla de arriba no nombraba, ya están (bloque 9, 4 dic 2026); también el diferencial termomagnético de 2 y 4 polos. El PDF con la lista completa es un documento interno y no está en el repo.

**Decisiones a tomar antes de cada bloque**

| Pregunta | Para qué bloque |
| --- | --- |
| ¿El fin de carrera y los demás sensores se quedan accionados (como un selector) o se sueltan al levantar el dedo (como un pulsador)? ¿Cada sensor tiene su propia designación (S, B) o todos usan S? | 9 |
| ¿El detector de presencia es solo un contacto seco o hace falta el sensor de 3 hilos (PNP/NPN) con alimentación? | 9 |
| ¿Qué temporizadores pide la cursada, con qué nombres y funciones (según la hoja del profesor)? Los de CADe_SIMU sirven de referencia | 10 |
| ¿El relé de falta de fase también vigila secuencia y subtensión, o solo la falta? | 11 |
| ¿Qué bornes usa el Dahlander en la cursada (1U 1V 1W / 2U 2V 2W) y con qué conexiones (triángulo = baja, doble estrella = alta)? | 11 |

**Riesgos propios de la etapa 2**

- Los potenciales del motor son una máscara de bits (L1, L2, L3, N, PE, +, −): el transformador pide potenciales nuevos para el secundario. Se diseña y prueba primero en el motor, antes de dibujar nada.
- El motor calcula tensión y no corriente: todo lo que dependa de corriente (bobina que se quema, cables con corriente) es un cambio de modelo, no un componente más. Por eso va aparte, en el bloque 12.
- Cada componente nuevo suma símbolos que tienen que coincidir con los de los apuntes: revisar la hoja de símbolos del profesor antes de dibujarlos.

### Etapa 3 — futuro, fuera de este plan

PLC con Ladder, electroneumática, Arduino.

La cursada de Rodrigo programa el PLC en **Machine Expert** (Schneider), no en el estilo de CADe_SIMU (que simula un S7-1200). Antes de diseñar el bloque del PLC hay que revisar qué lenguajes y qué aparatos usa la cursada (entradas y salidas del PLC, Ladder, tal vez bloques de función) y decidir qué parte simula Overá.

## Circuitos de prueba

El motor no se da por terminado hasta resolver bien estos circuitos. Cada uno queda como prueba
automática (`motor/tests/`) que se corre ante cada cambio.

| Circuito | Qué tiene que pasar |
| --- | --- |
| Arranque directo con retención | S1 arranca, 13-14 retiene, S0 para, H1 por 23-24 |
| Disparo del relé térmico | 95-96 conduce en reposo; al disparar abre y 97-98 enciende el piloto de falla |
| Inversión de giro con doble enclavamiento | Pulsar S2 con KM1 cerrado no hace nada; tras S0, S2 invierte el sentido |
| Inversión sin enclavamiento | Cerrar ambos contactores provoca corto entre fases; actúa la protección de su camino |
| Estrella-triángulo | Arranca en estrella, KT1 vence y pasa a triángulo, sin puentes falsos |
| Arranque secuencial | KM2 no arranca si KM1 no está en marcha |
| Temporizado a la conexión y a la desconexión | Los contactos conmutan exactamente al vencer el tiempo |
| Bobina con su propio NC en serie | Se detecta como circuito oscilante y la app no se cuelga |
| Falta de fase en el motor | El motor no gira y el térmico dispara pasado el tiempo |
| Bobina de 220 V entre dos fases | Advertencia de tensión incorrecta |
| Borne sin conectar | Se marca, sin falsos contactos (pendiente: se ve en el lienzo, bloque 4) |

Además, pruebas con circuitos aleatorios verifican reglas generales: una bobina sin camino cerrado
nunca se energiza, y dos contactores con enclavamiento mecánico nunca están cerrados a la vez.

## Interfaz y experiencia de uso

Dos modos: **editar** y **simular**. Cada mejora responde a una queja relevada sobre CADe_SIMU.

**Edición**

- Lienzo con grilla, zoom y desplazamiento con mouse o con dos dedos en el celular.
- Paleta de componentes por categoría, con buscador por nombre o borne ("KM", "95-96", "temporizador").
- Cables que se enganchan al borne y se trazan ortogonales solos. Un punto marca cada empalme y los
  bornes sueltos aparecen en rojo.
- Nombres automáticos (KM1, KM2…). Los contactos de un mismo aparato se vinculan eligiendo su nombre
  de una lista, sin tipearlo.
- Referencias cruzadas: debajo de cada bobina se listan sus contactos y dónde están.
- Panel de propiedades: tensión de bobina, tiempo del temporizador, cantidad de auxiliares, color de piloto.
- Rotar, copiar, pegar y deshacer o rehacer sin límite práctico.

**Simulación**

- Conductores coloreados por fase según AEA 90364: L1 marrón, L2 negro, L3 rojo, N celeste, PE
  verde-amarillo. El mando energizado se resalta.
- Pulsadores que se accionan manteniendo el clic o el dedo apretado.
- Motor animado con flecha de sentido de giro y rótulo de estrella o triángulo.
- Temporizadores con anillo de progreso.
- Panel de fallas: cada error se describe en castellano y, al tocarlo, el esquema hace zoom al lugar.
- Botones para disparar un térmico, cortar una fase o rearmar protecciones.
- Cámara lenta y paso a paso para ver la secuencia de conmutación.

**Más adelante**: un modo *inspector docente* que marque malas prácticas (piloto en paralelo con
A1-A2, mando sin fusible) y numeración automática de conductores.

## Formato de archivo y guardado

Los esquemas se guardan como JSON propio con número de versión (`version`, hoy 1). Si la app suma
campos nuevos, una función de migración actualiza los archivos viejos al abrirlos. Los tipos están en
`motor/src/esquema.rs`.

El archivo contiene:

- **Versión y datos** del esquema: título (más adelante autor y fecha).
- **Componentes**: id, tipo, nombre (designación), hoja (por defecto, la 1), posición, rotación y parámetros.
- **Cables**: borne de origen y borne de destino (más adelante, recorrido).

No guarda el estado de simulación: cada simulación arranca en reposo.

Formas de guardar:

1. **Automático en el navegador**, con lista de esquemas recientes.
2. **Descargar y abrir archivo** (extensión a definir).
3. **Link para compartir** con el esquema comprimido adentro. Abre una copia y no necesita servidor.
4. **Exportar** a PDF, SVG o PNG para entregar trabajos prácticos.
5. **En la nube con cuentas de usuario**, solo si la interfaz se hace en Lovable con Supabase.

### Etapas propuestas por Rodrigo (6 dic 2026, a ordenar con él)

- **Pantalla de inicio / dashboard:** proyectos recientes y «Mis proyectos», abrir rápido (nuevo, abrir archivo, ejemplos), tutoriales guiados y lo que sugiera la planificación. La planificación la hace ChatGPT (Rodrigo le pasa un brief); Claude la revisa contra el código antes de anotarla acá.
- **Organización del proyecto** (se puede hacer en cualquier momento entre bloques, en pasos chicos y sin tocar código del simulador):
  0. **Presencia en GitHub y automatización** (6 dic 2026, hecho en parte): `dependabot.yml`, CodeQL, flujo con un grupo de concurrencia por rama y permisos mínimos, `.editorconfig`, `CODEOWNERS`. A mano en la configuración del repo: descripción, web, temas, imagen de vista previa, protección de `main` (exigir que el flujo pase), alertas de seguridad, Discussions. Más adelante: releases con etiqueta, insignia de OpenSSF, DOI en Zenodo, cobertura.
  1. **Mapa del repo** (hecho, 7 dic 2026): `docs/` con subcarpetas (`planes/`, `informes/`, `guias/`, `arquitectura/`), un `docs/README.md` índice y un `docs/ARQUITECTURA.md` (motor ↔ interfaz, flujo de datos, dónde vive cada cosa). Al mover archivos, actualizar los enlaces de `README.md`, `AGENTS.md` y los planes.
  2. **Hoja de ruta pública** (hecha, 7 dic 2026): `ROADMAP.md` en la raíz (hecho, en curso, próximo, ideas) con lo mismo que Progreso pero escrito para usuarios; `CHANGELOG.md` por versión.
  3. **README de vitrina** (hecho sin capturas, 7 dic 2026; las capturas y GIF las puede sacar Codex con el navegador de Rodrigo): portada con capturas y GIF, badges (licencia, estado del flujo, página), qué simula (tabla de componentes), cómo probarlo, cómo compilarlo, preguntas frecuentes, mapa del repo, enlaces a la hoja de ruta y a cómo colaborar.
  4. **Orden interno del código** (`AGENTS.md` corto y CSS viejo retirado, hecho; nombres revisados, no hace falta mover nada): revisar carpetas de `app/src/` (editor, shell, ejemplos) y `motor/tests/` por tema, nombres coherentes y CSS viejo sin uso; `AGENTS.md` más corto (lo histórico va a `docs/historial/`).
  5. **Ayudas de proyecto** (hechas, 7 dic 2026): `docs/guias/` para agregar un componente nuevo (motor, símbolo, prueba, documentación) y para la rutina de cierre.
  Regla: cada paso se sube por separado y se verifica que el flujo de GitHub siga en verde y que ningún enlace quede roto.

## Hoja de ruta

Nueve bloques en orden. Cada uno se sube a `main`, GitHub lo prueba y publica, y Rodrigo lo prueba en
la página antes de pasar al siguiente. El motor va primero y completo, porque la interfaz depende de él.
El estado actual de cada bloque está en `AGENTS.md` (sección Progreso).

| Bloque | Entregable | Terminado cuando |
| --- | --- | --- |
| 0. Esqueleto | Proyecto Rust + app Vite, compilación a WebAssembly y pruebas automatizadas | La página llama al motor en Rust y muestra la respuesta |
| 1. Motor: red y mando | Nodos, potenciales, fuentes, pulsadores, contactor, relé térmico, piloto | Pasa arranque directo y disparo del térmico |
| 2. Motor: tiempo | Reloj propio, retardos, temporizadores, enclavamiento mecánico, detección de oscilación | Pasan inversión, secuencial, temporizados y bobina oscilante (solo mando) |
| 3. Motor: potencia y fallas | Fases, motores de 3 y 6 bornes, sentido de giro, estrella/triángulo, cortos y protecciones | Pasan los circuitos de prueba |
| 4. Lienzo | Grilla, zoom, colocar, mover y rotar componentes, cablear con enganche | Se dibuja un arranque directo completo a mano |
| 5. Símbolos y propiedades | Set IEC de la etapa 1, panel de propiedades, nombres automáticos, referencias cruzadas | Todos los componentes de la etapa 1 en la paleta |
| 6. Simulación visual | Modo simular, colores por fase, pulsadores, motor animado, panel de fallas, cámara lenta | Se simulan los circuitos de referencia desde la interfaz |
| 7. Guardar y exportar | Guardado automático, archivo, link compartible, deshacer, PDF/SVG/PNG | Un esquema se guarda, se comparte y se reabre igual |
| 8. Publicación | App en línea con link y prueba con circuitos reales de la cursada | Rodrigo y un compañero arman un TP completo sin ayuda |

La interfaz (bloques 4 a 8) la hace Claude sobre este repo; OpenCode toma tareas acotadas en ramas
`opencode/*`. El bloque 8 se cerró el 2 dic 2026 (Rodrigo): con la etapa 1 ya arma los distintos tipos de arranque, y la prueba con un TP completo espera a la etapa 2.

### Pendientes anotados

Ideas que surgieron probando y que tienen un lugar en la hoja de ruta, para que no se pierdan:

| Pendiente | Cuándo |
| --- | --- |
| Alimentación de continua 24 Vcc (+ y −) y tensión nominal elegible por bobina (220 Vca / 24 Vcc) | Bloque 5 — hecho |
| Abrir los ejemplos en el editor (con su dibujo) | Bloque 5 — hecho |
| Selector con contacto NC (11-12) en la paleta | Etapa 2 (componentes) |
| Más temporizadores (como en CADe_SIMU): conexión y desconexión combinado, intermitente/cíclico, a impulso, etc. | Etapa 2 (componentes) |
| Avisar al dibujar dos veces los mismos polos o el mismo 95-96 de un aparato | Bloque 7 — hecho |
| Bobina con mucha más tensión que la nominal: que se queme en vez de cerrar | Etapa 2 |
| Fuentes de continua en serie, + o − a PE, bobina entre fase y PE | Etapa 2 (hoy: simplificación) |
| Contactos que se dibujan abiertos/cerrados y accionar tocando el símbolo | Bloque 6 — hecho |
| Cables que se acomodan solos al mover un componente, sin pasar por encima de otros símbolos | Bloque 7 — hecho |
| Selección múltiple en el celular (hoy es solo con mouse) | Junto con el anterior |
| Mostrar las rpm del motor | Bloque 6 — hecho (rpm de chapa, `parametros.rpm`) |
| rpm que cambien con la carga y el arranque (aceleración, estrella más lenta, frenado al cortar) | Etapa 2 (necesita modelo mecánico) |
| Abrir archivos de CADe_SIMU (.cad) y pasarlos a .ovc. Formato cerrado: hacen falta archivos .cad de muestra para estudiarlo, sin garantía de lograrlo | Bloque 7 — hecho (importa los `.cad` de muestra; sin PLC, temporizador 10066 ni selector 6020) |
| Cables que muestren corriente circulando (hoy el motor calcula tensión, no corriente) | Etapa 2 (motor) |

## Riesgos y decisiones abiertas

**Riesgos**

| Riesgo | Cómo se mitiga |
| --- | --- |
| El alcance crece y nunca se termina | Etapa 1 cerrada; todo lo nuevo va a la etapa 2 o 3 |
| Integrar WebAssembly en Lovable da problemas | Si falla, la interfaz se hace con un agente sobre este repo |
| Símbolos que no coinciden con lo que pide el profesor | Revisar el set de la etapa 1 contra apuntes de la cursada antes del bloque 5 |
| Perder el hilo entre sesiones | `AGENTS.md` lleva el progreso y el paso actual; commits chicos |
| Comportamiento "correcto" según el motor pero distinto a lo que se enseña | Validar los circuitos de prueba con Rodrigo antes de cerrar cada bloque |

**Decisiones**

- [x] Interfaz con un agente sobre este repo (decidido después del bloque 3).
- [x] Nombre de la app: Overá. Archivos `.ovc` ("Overá circuito").
- [x] Tensiones por defecto: 3×380/220 V 50 Hz y bobinas de 220 V.
- [x] Mando y potencia en un mismo lienzo (como CADe_SIMU). El archivo guarda la hoja de cada
      componente para sumar hojas separadas más adelante.
- [x] Compilación y publicación con GitHub Actions + Pages (no hace falta instalar Rust en la PC).
- [ ] Conseguir apuntes o esquemas de la cursada para validar símbolos y circuitos.


**Contactos genéricos (4 dic 2026).** Los contactos NA/NC (1 a 4 polos) se enlazan por designación con el aparato dueño en lugar de tener un símbolo por aparato. Los sensores quedan como cuerpo + contactos. Los símbolos sueltos viejos se ocultan de la paleta pero siguen abriéndose. Pendiente: que el importador de `.cad` genere contactos genéricos (hoy genera los viejos, que funcionan igual).
