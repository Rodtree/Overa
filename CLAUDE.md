# Overá — notas para Claude

Simulador web de mando y potencia (tipo CADe_SIMU). Plan completo:
https://claude.ai/artifact/7F4Ek2GjsozDwYhWVcZ8Rf

## Cómo se trabaja

- Un bloque por vez; Rodrigo confirma cada bloque probándolo en https://rodtree.github.io/Overa/
- Todo se sube a `main`; GitHub Actions prueba, compila a WebAssembly y publica.
- En el entorno de Claude no se puede compilar a WebAssembly: se prueba con
  `cargo test` y la app con un motor de reemplazo temporal (ver historial).
- Commits chicos y frecuentes, y actualizar **Progreso** abajo en cada paso:
  la sesión puede cortarse por falta de tokens a mitad de un bloque.
- Al retomar después de un corte: leer **Progreso**, decirle a Rodrigo dónde
  quedó y preguntar si seguir (salvo que él ya haya dicho "proseguí").

## Progreso

| Bloque | Estado |
| --- | --- |
| 0. Esqueleto | Hecho y confirmado por Rodrigo |
| 1. Motor: red y mando | Hecho y confirmado por Rodrigo |
| 2. Motor: tiempo | Hecho y confirmado por Rodrigo |
| 3. Motor: potencia y fallas | Hecho y publicado; falta que Rodrigo lo pruebe |
| 4–8. Interfaz, guardado, publicación | Pendiente |

### Paso actual

Bloque 3 publicado (motor, ejemplos de inversión y estrella-triángulo con potencia, panel de motores). Esperando confirmación de Rodrigo. Después del bloque 3: ayudarlo a configurar OpenCode + OmniRoute, y decidir Lovable vs. Claude para la interfaz (bloques 4–8). Diseño del bloque 3:
- Motores: 3 bornes (U1 V1 W1 PE, estrella interna), 6 bornes (U1-U2, V1-V2, W1-W2, PE), monofásico (U1-U2, PE).
- Trifásicos con fasores: tensión de cada devanado; un nodo flotante (centro de estrella) vale el promedio
  de los extremos opuestos conocidos. Secuencia directa → horario, inversa → antihorario, desequilibrio → falta de fase.
  6 bornes: devanado ≈220 V → estrella, ≈380 V → triángulo.
- Falta de fase: el relé térmico o guardamotor cuyos polos tocan los nodos del motor dispara a los 4 s (`RETARDO_FALTA_DE_FASE_MS`).
- Cortocircuito: se prueba abrir cada fusible / termomagnética / guardamotor que conduce; dispara el que elimina
  el corto dejando más bornes con tensión (el más cercano a la falla). Sin ninguno → falla que detiene, como antes.
- Advertencias nuevas: `disparo {nombre, motivo}` y `falta_de_fase {nombre}`. Estado del dispositivo: `motor {marcha, conexion?}`.
- Fusible acepta polos 1-2, 3-4, 5-6.
