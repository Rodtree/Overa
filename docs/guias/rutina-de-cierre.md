# Rutina de cierre de un bloque

Cuando Rodrigo confirma que un bloque funciona en la página, el agente externo (Codex) hace tres
tareas, **cada una en su rama `gpt/<tarea>`** y nunca en `main`. Claude revisa y une.

| Tarea | Qué entrega | Rama sugerida |
| --- | --- | --- |
| 1. Pruebas extra | Más casos en `motor/tests/` o `app/src/editor/*.test.ts` | `gpt/pruebas-bloque-N` |
| 2. Preguntas frecuentes | La sección del `README.md` actualizada con lo nuevo | `gpt/faq-bloque-N` |
| 3. Cacería de errores | Un informe en `docs/informes/` con pasos para reproducir; **no toca código** | `gpt/errores-bloque-N` |

## Reglas

- Verificá cada dato contra el código antes de escribirlo: no inventes funciones ni comportamientos.
- Pegá en la respuesta la **salida completa** de `cargo test` y `npm test`. Sin esa salida, la tarea no
  se da por hecha.
- Subí la rama (`git push -u origin gpt/<tarea>`) y avisá a Rodrigo; Claude la revisa antes de unirla.
- Los archivos del repo van con fin de línea LF (`.gitattributes`). Si el diff es enorme, es CRLF.
- Sin copiar código ni íconos de terceros (licencia del repo: PolyForm Noncommercial 1.0.0).

## Plantilla del informe de errores

```
# Informe de errores — bloque N

Fecha, versión (commit) y navegador.

## Hallazgo 1: título corto
- **Gravedad:** alta / media / baja
- **Pasos para reproducir:** 1… 2… 3…
- **Esperado:** …
- **Obtenido:** …
- **Dónde mirar:** archivo y función, si se sabe
```
