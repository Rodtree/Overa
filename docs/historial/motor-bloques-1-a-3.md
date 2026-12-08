# Cómo quedó el motor (bloques 1 a 3 y 5)

Reglas del motor: nodos, potenciales, tiempo, motores y protecciones. Movido desde `AGENTS.md`.

- Un aparato por designación (los símbolos con el mismo nombre comparten bornes). Nodos con
  unión de conjuntos sobre cables y contactos cerrados. Potenciales como máscara de bits
  L1=1, L2=2, L3=4, N=8, PE=16, + = 32, − = 64 (fuente `alimentacion_continua`, bornes "+" y "-", 24 Vcc).
- Bobinas y pilotos: con menos tensión que `tensionNominal` no cierran; con más, cierran y avisan
  (`TensionIncorrecta`). Juntar + con −, o continua con alterna, es cortocircuito.
- Reloj propio en ms con cola de eventos. Contactores cierran a 20 ms y abren a 15 ms.
  Temporizadores con `parametros.retardoMs` (5000 por defecto). Enclavamiento mecánico con
  `parametros.vincula` (dos contactores). Oscilación: más de 10 conmutaciones en 500 ms → falla.
- Motores: 3 bornes (U1 V1 W1, estrella interna), 6 bornes (U1-U2, V1-V2, W1-W2), monofásico
  (U1-U2). Trifásicos con fasores; un nodo flotante (centro de estrella) vale el promedio de los
  extremos opuestos conocidos. Secuencia directa → horario, inversa → antihorario, desequilibrio →
  falta de fase. 6 bornes: devanado ≈220 V → estrella, ≈380 V → triángulo.
- Falta de fase: el relé térmico o guardamotor cuyos polos tocan los nodos del motor dispara a los
  4 s (`RETARDO_FALTA_DE_FASE_MS`).
- Cortocircuito: se prueba abrir cada fusible / termomagnética / guardamotor que conduce; dispara el
  que elimina el corto dejando más bornes con tensión (el más cercano a la falla). Sin ninguno →
  falla que detiene la simulación.
- API para el navegador (`motor/src/lib.rs`): `new Simulacion(esquema)`, `accionar(accion)`,
  `avanzar(ms)`, `msHastaProximoEvento()`, `estado()`.
