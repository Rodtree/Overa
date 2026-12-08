# Documentación de Overá

Todo lo que no es código está acá. Si es tu primera vez, empezá por **Arquitectura**.

| Quiero… | Leé |
| --- | --- |
| Entender cómo se arma el proyecto | [`ARQUITECTURA.md`](ARQUITECTURA.md) |
| Resolver dudas de uso | [`FAQ.md`](FAQ.md) |
| Ver el plan completo, el modelo de simulación y las decisiones | [`PLAN.md`](PLAN.md) |
| Saber qué está hecho y qué sigue | [`../ROADMAP.md`](../ROADMAP.md) y [`../AGENTS.md`](../AGENTS.md) (sección Progreso) |
| Agregar un componente nuevo | [`guias/agregar-un-componente.md`](guias/agregar-un-componente.md) |
| Cerrar un bloque (rutina para agentes) | [`guias/rutina-de-cierre.md`](guias/rutina-de-cierre.md) |
| Probar la app sin compilar WebAssembly | [`guias/probar-sin-wasm.md`](guias/probar-sin-wasm.md) |
| Ver propuestas futuras (app de escritorio, sitio de descargas) | [`planes/`](planes/) |
| Leer informes de búsqueda de errores | [`informes/`](informes/) |
| Ver el historial detallado de decisiones por bloque | [`historial/`](historial/) |
| Usar la imagen de vista previa del repo | [`imagenes/`](imagenes/) |

## Mapa de carpetas

```
docs/
├── README.md          ← este índice
├── ARQUITECTURA.md    ← motor, interfaz y cómo se hablan
├── FAQ.md             ← preguntas frecuentes de uso
├── PLAN.md            ← plan maestro (alcance, modelo, componentes, hoja de ruta)
├── guias/             ← cómo hacer tareas repetidas
├── planes/            ← propuestas que todavía no se implementaron
├── informes/          ← informes de cacería de errores
├── historial/         ← detalle de lo que se hizo en cada bloque
└── imagenes/          ← capturas y arte del repo
```

Convenciones: castellano rioplatense, un tema por archivo, nombres en mayúsculas para documentos
grandes y en minúsculas con guiones para guías. Al mover o renombrar un archivo, actualizá los enlaces
(`grep -rn "nombre-viejo" .`).
