# Etapa 6, prueba manual, vuelta 1

Resultado: **falló** (Horacio, 2026-12-08). Lo que cuenta, tal cual:

1. **Franja de copia guardada (`/operations` y dashboard):** debería implementarse con `Item` (el componente global), como las otras páginas que ya tienen un mensaje de alerta o notificación. Lo mismo la del dashboard.
2. **Tooltip de "Crear tienda":** se ve por detrás del tooltip propio del botón sobre "upgrade to pro" (problema de capas / superposición de tooltips).
3. **Al volver a Online la franja no desaparece sola**, al menos no de inmediato. No se sabe si hay que esperar más. (Esperado: con conexión y la página servida de copia, la franja ya ofrece "Actualizar"; hay que decidir si debe desaparecer al volver la red o cambiar a un estado "ya hay conexión, actualizá". Revisar qué dice el spec 6.2 y qué hace hoy.)

## Qué se pide
- Revisar `agent-os/refactor-log.md` para ver cómo las otras páginas muestran alertas con `Item` y usar lo mismo en `SavedCopyBanner`.
- Arreglar la superposición de tooltips en el botón de crear tienda.
- Investigar por qué la franja no reacciona al volver la red y corregirlo (o justificarlo contra el spec).
