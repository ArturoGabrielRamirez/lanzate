# Etapa 1 (Navi, conversaciones): informe del tester, vuelta 1

Resultado: **LISTO**. Los tests pasan y no hay fallos en el código. Estado: lista para QA manual. El tester devolvió el informe por mensaje y lo guardó el coordinador (2026-12-12).

## Tests escritos (`__tests__/features/ai-assistant/`)

1. `navi-conversations-auth.test.ts` (10 casos): sin sesión, id vacío, tienda sin acceso (incluye empleado que la perdió), con acceso (la data recibe el `userId` de la sesión aunque el cliente mande otro), conversación ajena igual a inexistente, acceso perdido, caso feliz.
2. `conversation-data-where.test.ts` (4 casos, `prisma` mockeado): `findMany` con `storeId` y `userId`; `findFirst` con `{ id, userId }`; `null` si no hay fila.
3. `conversation-views.test.tsx` (4 casos, `render-with-intl`): con error muestran el texto de `aiAssistant.history.loadError` y nunca la clave cruda; con éxito no hay error.

## Corridas

- `bun run test navi-conversations-auth conversation-data-where conversation-views`: 3/3 archivos, 18 tests (verificado por el coordinador).
- Filtro `features/ai-assistant`: 13/13 archivos, 85 tests; sin `*.integration.test.ts` ni `*.dbtest.ts` en el filtro.
- `bunx tsc --noEmit` y `bunx eslint` de los archivos nuevos: sin errores.
- `bun run test:db`: no corrido (falta `TEST_DATABASE_URL`); no hace falta, el filtro por `userId` se prueba con `prisma` mockeado.

## Prueba manual (Arturo, en local) — PENDIENTE

Estado: **sin probar**. Se hace cuando se decida habilitar Navi (ver `agent-os/refactor-log.md`, sección 6, «Navi en el lanzamiento»). Usar dos ventanas: dueño y empleado activo de la misma tienda con Navi.

1. **Dueño, camino feliz.** Abrir Navi, mandar un mensaje, abrir el historial: aparece la conversación; al entrar se leen los mensajes, sin campo para escribir.
2. **Empleado, solo lo suyo.** Como empleado mandar un mensaje: en el historial ve solo la suya, no la del dueño. Como dueño: ve solo las suyas, no las del empleado (decisión 10.2).
3. **Empleado dado de baja.** Con el historial abierto como empleado, sacarlo de la tienda desde el dueño y reabrir el historial: «No se pudo cargar. Probá de nuevo más tarde.», sin datos ni texto crudo como `errors.store.notFound`.
4. **Sin sesión.** Con el historial abierto, cerrar sesión en otra pestaña y reabrir el historial: mismo texto fijo.
5. **Inglés.** Repetir el paso 4 con la interfaz en inglés: texto traducido.
6. **Sin conexión.** DevTools, Network, Offline, abrir el historial: no queda el spinner girando para siempre.
7. **Visual.** El texto de error se ve centrado y en color destructivo, en la lista y en la lectura, también en móvil.

## Hallazgos

Ninguno bloqueante.

## Archivos

`__tests__/features/ai-assistant/navi-conversations-auth.test.ts`, `conversation-data-where.test.ts`, `conversation-views.test.tsx`.
