# Etapa 2a: revisión de código, vuelta 2

Fecha: 2026-12-05. Resultado: **LISTO** (sin bloqueantes ni importantes). Estado de la etapa: `en tests`.

Alcance: solo la corrección hecha tras `stage-2a-skill-contrast-1.md` y `stage-2a-code-review-1.md`.

## Verificación

- `bunx tsc --noEmit`: sin errores en `features/offline/**`, `scripts/build-service-worker.ts` ni `next.config.ts`.
- `bunx eslint` sobre `features/offline`, `scripts/build-service-worker.ts`, `next.config.ts` y `eslint.config.mjs`: limpio.

## Los 3 importantes

1. **Guardado que falla (`handleStatic`, `refreshImage`):** resuelto. El `put` va en una promesa con `.catch(warn)` y `event.waitUntil(save)`; la respuesta se devuelve siempre. `handleStatic` y `refreshImage` reciben el `event`. Las páginas (`handleAllowedDocument`) también guardan con `waitUntil` y `.catch`. La clonación (`response.clone()`) se hace antes de devolver la respuesta, así que el cuerpo sigue libre.
2. **Gana el temporizador sin copia:** resuelto. Si `outcome.kind === 'timeout'` y `serveSavedDocument` devuelve `type === 'error'`, se devuelve `network`. Sin regresión: el manejador de la respuesta tardía se registró antes sobre la misma promesa y clona antes de que `respondWith` consuma el cuerpo; si la red rechaza, `respondWith` ve un error de red (igual que sin worker); una `opaqueredirect` tardía se entrega tal cual y no se guarda. Con red caída (`failed`) sigue `Response.error()` si no hay copia.
3. **Chequeo del build:** resuelto. `build-service-worker.ts` verifica que `public/sw.js` exista, no esté vacío y contenga el `BUILD_ID` (inyectado por `define`); si no, termina con código 1 y `next build && bun scripts/build-service-worker.ts` falla. El paso manual de Vercel (Build Command) quedó anotado en el spec.

## Menores aplicados

- Contraste 4: `headers()` para `/sw.js` en `next.config.ts` (`Content-Type`, `Cache-Control: no-cache`, `nosniff`); sin CSP. Correcto.
- Contraste 5: `ignoreVary` en `findStaticMatch` y `saveOne`. Correcto.
- Contraste 8 / code-review 3: `run` llama `stopUpdateChecks?.()` si `cancelled` al volver del `await`. Correcto.
- Code-review 1: `public/sw.js` en `globalIgnores` y en el `ignores` final de `eslint.config.mjs`. Correcto.

Aceptados sin tocar (por decisión del coordinador): contraste 6, 7, 9, 10, 11; code-review 2 y 4.

## Hallazgos nuevos

Ninguno.

## Documentación actualizada

- `tasks.md`: estado de la 2a en `en tests` (vuelta 2).
- `spec.md`: línea nueva en "Lo que cambió al implementar" con las correcciones.
- `refactor-log.md`, `audits/*.md`, `docs/*.md`: sin cambios (no hay UI ni notas afectadas).
