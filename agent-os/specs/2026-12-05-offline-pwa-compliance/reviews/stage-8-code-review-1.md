# Etapa 8 (parcial: DELETE_DOCS), revisión de código, vuelta 1

Revisión (2026-12-08) del código sin commitear de `DELETE_DOCS` (diferido de la etapa 5, `stage-5-code-review-2.md` hallazgo 3 y `stage-5-code-review-3.md`).

Resultado: **CON OBSERVACIONES**. Estado: `en revisión` (parcial: código DELETE_DOCS).

Verificación: `bunx tsc --noEmit` sin errores; `bunx eslint` sobre los 5 archivos de código sin avisos. No se corrió la suite: no hay ningún test nuevo ni cambiado (`git status` sobre `__tests__` vacío).

## Hallazgos

1. **Importante, el borrado se puede perder para siempre.** Dos caminos guardan el registro de sesión nuevo (sin la tienda perdida) aunque el borrado no se haya hecho, y la próxima corrida ya no ve la tienda en `previousStores`:
   - `revalidate-offline-access.ts`: `sendServiceWorkerMessage` devuelve `null` si el worker no contesta en 15 s, hubo error o no estaba activo, y el código sigue a `saveSessionRecord`. Las páginas de la tienda perdida quedan servibles sin red y nada las vuelve a intentar.
   - `run-offline-preload.ts`: el registro se guarda al principio (justo después de leer el previo) y el `DELETE_DOCS` se envía varios pasos después. Si entre medio la corrida se corta (`assertCurrent`, cierre, caída de red), el registro ya está guardado y el borrado nunca se reintenta. Además `params.sendMessage` ignora el `null`.
   Cambiar: mover el envío antes de guardar el registro y no guardar (o no avanzar la lista de tiendas) cuando el borrado devolvió `null` habiendo un worker; o guardar en el registro las URL pendientes de borrar y reintentarlas. Hay que distinguir "sin worker registrado" (nada que borrar) de "falló". Test para cada caso (mensaje que falla, corrida cortada antes de enviar).

2. **Importante, la tienda que solo perdió `canSell` queda sin página.** `revalidateOfflineAccess` borra sus dos páginas, pero la precarga que corre después no la repone: `shouldRunPreload` decide solo por el conjunto de `storeIds` (no mira `canSell`), así que con el mismo conjunto y estado fresco da `skipped: fresh` y la tienda, a la que la persona sigue teniendo acceso, no tiene página guardada hasta que venza la frescura. El comentario de `run-offline-preload.ts` ("se vuelve a guardar justo abajo") solo vale cuando la precarga corre. Cambiar: en la revalidación borrar solo las tiendas que salieron de la lista (`lostStoreIds`), o forzar la precarga cuando hubo `lostCanSellStoreIds` (`onStoresChanged` hoy no hace nada para eso). Test: tienda que pierde solo `canSell`, con precarga fresca.

3. **Importante, faltan los tests que pide la tarea.** La tarea los lista (tipo, handler con generación, `revalidate-offline-access.test.ts`, precarga, helper `listLostStoreDocumentUrls`) y estaba marcada hecha; se desmarcó. Casos mínimos del handler: URL de otro origen, ruta no permitida y página `offline` ignoradas (`deleted: 0`) y que no se toca `META_CACHE`/otras cachés; borra ambas casas en todos los idiomas; sube la generación y un `precacheDocs` en vuelo termina con `skipped: cleared`; borra la entrada `serve` que apunta a la copia y deja una de otra copia; sin `DOCS_CACHE` devuelve 0.

4. **Menor, coincidencia por `savedAt`.** Es una marca en milisegundos y no es única entre páginas (guardadas casi juntas, o con un reloj inyectado en tests): una entrada `serve` de otra página con la misma marca se borra. Efecto acotado (se pierde la nota de "copia servida" de esa pestaña, no datos). Una entrada `serve` cuya copia no tenía `savedAt` (`null`) nunca coincide y queda huérfana, pero ya era el caso antes de este código. Aceptable; dejarlo anotado en el comentario o comparar también la ruta si `serve` la guardara.

5. **Menor, costo en precargas en vuelo.** Subir `docsGeneration` aunque `keys.size === 0` (todas las URL rechazadas) corta igual una precarga en curso de otra pestaña (`skipped: cleared`). Subirla solo si hay claves válidas. Con la precarga propia no hay problema: el bootstrap envía `DELETE_DOCS` y recién después `PRECACHE_DOCS`, ambos esperados.

## Lo que se verificó y está bien

- **(1) Validación:** `deleteDocs` usa el mismo origen, `isAllowedDocumentPath` y `documentCacheKey` que `precacheDocs`, y además excluye la pantalla `offline`. Solo abre `DOCS_CACHE` (con `caches.has` antes, para no crearla) y `META_CACHE` (idem); no puede borrar de la caché estática ni de la de pantallas. `urls` no array se trata como vacío.
- **(2) Generación:** sube antes de cualquier `await` de borrado, y `storeDocument` revisa la generación tres veces antes del `put`, así que una descarga en vuelo de esa URL no se vuelve a guardar.
- **(4, parte)** En revalidate el envío va después de `clearStoreSnapshots`, con `shouldSend` que consulta la época (no envía si un cierre ya pidió `CLEAR_DOCS`) y `assertCurrent` antes de guardar el registro. En la precarga, el registro previo solo cuenta si `ownerId` coincide, así que no mezcla cuentas.
- **(6) Otra cuenta:** con dueño distinto, `previousStores = []` (nada se borra por diferencia) y `SET_OWNER` con otro dueño ya borra `DOCS_CACHE` completa y sube la generación, así que no quedan páginas de tiendas ajenas.
- Helper: URL de ambas casas en todos los idiomas, sin duplicar subdominios, independiente del rol. Sin Prisma, imports con `@/`, tipos y mapa de respuestas completos.

## Documentación puesta al día

- `tasks.md`: `Estado` de la etapa 8 y casilla de la tarea (vuelve a pendiente hasta cerrar los hallazgos).
- `spec.md`: sin cambios (sigue el plan). La nota de `spec.md:811` (a) se cerrará cuando la etapa pase a tests.
- Sin cambios en `refactor-log` (no hay UI) ni en `audits/*.md`/`docs/*.md`.
