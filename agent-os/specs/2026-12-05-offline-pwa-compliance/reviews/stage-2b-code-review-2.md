# Etapa 2b, revisión de código, vuelta 2 (2026-12-05)

Alcance: la corrección hecha tras `stage-2b-skill-contrast-1.md` y `stage-2b-code-review-1.md`. Veredicto: **LISTO**.

Comprobado: `bunx tsc --noEmit` sin errores; `bunx eslint` sobre `features/offline`, `__tests__/features/offline` y `app/[locale]/(offline)` sin avisos; `bun run test offline`: 21 archivos, 300 tests pasan.

## Verificación punto por punto

- **Pantalla en `lanzate-offline-<BUILD_ID>`.** `install` la baja con `redirect: 'manual'` y solo guarda respuestas que pasan `isCacheableDocumentResponse` (`precacheOfflineScreens`). `storeOfflineScreen` no usa la generación: `CLEAR_DOCS` (`clearDocs`) borra solo `DOCS_CACHE` y `META_CACHE`, y `setOwner` solo `DOCS_CACHE`. `activate` borra los `lanzate-offline-*` de otros builds. `PRECACHE_DOCS` no repite el pedido si `hasOfflineScreen` ya la tiene. Nunca escribe en meta ni en `meta/serve`.
- **No queda como copia de otra ruta.** `pickCachedDocument` devuelve la ruta `/offline` cuando no hay copia. `serveSavedDocument` la trata aparte (`readOfflineScreen`) y no llama a `writeServeEntry`, así que la página no se marca como "copia guardada". Si quedara una entrada vieja de `/offline` en `lanzate-docs-v1` (de la 2a), tampoco se sirve desde ahí.
- **`/offline` no entra por los manejadores de documentos.** No está en `ALLOWED_DOCUMENT_PATTERNS` ni en `PRIVATE_DOCUMENT_PATTERNS`, así que `classifyRequest` la deja pasar a la red (el botón "Reintentar" funciona).
- **Tope de 10 s en `handlePrivateDocument`.** Misma estructura que `handleAllowedDocument`: promesa de red con manejadores de éxito y fallo (sin rechazo sin capturar), `cancel(timer)`, y con tiempo vencido y sin nada guardado devuelve la promesa `network`. No guarda nada (páginas privadas), por lo que no hay `cache.put` que proteger. `handleAllowedDocument` quedó igual que en la vuelta 2a (`event.waitUntil(save)`, guardado tardío con `waitUntil`).
- **`shouldSend`.** Solo lo pasa `clearOfflineData` (`CLEAR_DOCS`, desde el watcher). `SET_OWNER` y `PRECACHE_DOCS` no lo usan, y `shouldSend` se evalúa justo antes de `postMessage`, después de `ready`: sin carrera con un inicio de sesión rápido y sin mensajes perdidos.
- **`getRegistration()` antes de `ready`.** No pierde mensajes del bootstrap: `registerServiceWorker` espera a `register()` antes de enviar nada, y después de eso el registro existe. En `/offline` o el login sin registro devuelve `null` en vez de colgarse.
- **Crecimiento y prefijos.** El cache nuevo tiene como mucho 2 entradas (es/en) por build y los de otros builds se borran en `activate`. `lanzate-offline-` no es prefijo de `lanzate-docs-v1`, `lanzate-meta-v1`, `lanzate-images-v1` ni `lanzate-static-`, y ninguna limpieza por prefijo del worker lo confunde. La limpieza de desarrollo (`lanzate-*`) lo incluye a propósito.
- Documentación: `spec.md` (tabla de caches y `## Lo que cambió al implementar`) y `tasks.md` coinciden con el código.

## Hallazgos

Sin bloqueantes ni importantes.

- **Menor 1 (tests, para la etapa de tests).** El ajuste de `sw-handlers.test.ts` es de 4 líneas. Faltan tests del cache propio (install, `CLEAR_DOCS` y cambio de dueño no la tocan, `activate` borra otros builds, no se reescribe si existe), del tope de 10 s del manejador privado y de `shouldSend`. El test `the offline screen path is allowed in the list` tiene un nombre engañoso (ya no es "allowed", se guarda en otro cache).
- **Menor 2.** Si el `install` de un build nuevo no pudo bajar la pantalla, `activate` igual borra la del build anterior y queda sin pantalla hasta el próximo `PRECACHE_DOCS` del bootstrap (`readOfflineScreen` ya cae al otro idioma, pero no al build anterior). Ventana chica, sin cambio pedido.
