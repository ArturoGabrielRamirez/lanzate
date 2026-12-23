# Etapa 8 (parcial: DELETE_DOCS), revisión de código, vuelta 2

Revisión (2026-12-08) de la corrección de los hallazgos 1, 2 y 5 de `stage-8-code-review-1.md` (el 4 quedó anotado en `spec.md`).

Resultado: **LISTO para el código de DELETE_DOCS** (sin bloqueantes ni importantes nuevos). La etapa 8 sigue `en revisión` por el hallazgo 3 (tests, todavía no escritos: `grep DELETE_DOCS __tests__` vacío) y por el resto de sus tareas. Estado del código: `código DELETE_DOCS en tests`.

Verificación: `bunx tsc --noEmit` sin errores; `bunx eslint` sobre los 7 archivos de código sin avisos.

## Hallazgos de la vuelta 1

1. **Cerrado.**
   - `revalidate-offline-access.ts`: el envío va antes de `saveSessionRecord`. `null` con worker registrado (`hasServiceWorkerRegistration`) devuelve `'no-response'` sin guardar: el registro viejo conserva la tienda perdida y la próxima corrida la vuelve a ver en `previousStores`. `'no-response'` no consume el tope de 5 min (el bootstrap solo lo arranca con `'answered'`), así que reintenta en el siguiente foco/`online`. Sin worker (o sin `serviceWorker` en el navegador) se sigue y se guarda: no hay nada que borrar. Con `shouldSend` falso (cierre en curso) devuelve `null`, `assertCurrent` lanza y el resultado es `'cut'`.
   - `run-offline-preload.ts`: el registro previo se lee, el `DELETE_DOCS` se envía y se espera, y recién después se guarda el registro nuevo; un `null` con worker lanza `NoResponseError` (`failed`/`no-response`) sin guardar. Una corrida cortada antes del guardado deja el registro viejo, así que el borrado se reintenta.
   - Otra cuenta: `previousStores = []` si el `ownerId` difiere, así que no hay borrado ni bloqueo; el cierre de sesión no pasa por acá (`CLEAR_DOCS` aparte).
2. **Cerrado, coherente con el plan.** `listLostStoreDocumentUrls` usa solo `lostStoreIds`. Los documentos que se precargan no dependen de `canSell` (`listPreloadDocuments`), así que una tienda que solo perdió `canSell` sigue siendo una tienda con acceso y conserva sus páginas; sus datos (snapshots) sí se borran (el bucle `lostIds` incluye `lostCanSellStoreIds`). Esto relaja la letra de 4.7 (`spec.md:330`, "pasó a canSell:false → borra ... su URL en docs"); está anotado en `## Lo que cambió al implementar`. Es el camino que ofreció la vuelta 1; aceptado.
5. **Cerrado.** `deleteDocs` devuelve `{ deleted: 0 }` sin subir la generación cuando no hay claves válidas.

## Observaciones menores (no bloquean)

- **Costo del reintento:** con un worker registrado que no contesta, cada foco/`online` hace la acción de sesión y espera hasta 15 s en `revalidate`, y otros 15 s en la precarga (que vuelve a intentar el mismo borrado). No es un bucle (no hay temporizador; `inFlight` serializa y la precarga con `no-response` no se reprograma), pero conviene que el test lo deje fijado.
- **Mientras el borrado falla**, la precarga de las demás tiendas de la misma cuenta también se frena (`failed`/`no-response`) y el aviso "Perdiste acceso" se difiere hasta que el borrado funcione. Los snapshots de la tienda perdida ya se borraron, así que no queda dato servible, solo la página. Aceptable; no se da con otra cuenta.
- Worker registrado pero todavía no activo: `ready` espera; si nunca activa, el envío queda colgado (igual que `SET_OWNER`/`CLEAR_DOCS`, preexistente).

## Pendiente para cerrar la etapa (parcial)

- Hallazgo 3: tests (tipo, handler con generación y casos de la vuelta 1, `revalidate-offline-access.test.ts` con mensaje que falla / sin worker / corrida cortada, precarga con borrado fallido y con otra cuenta, helper `listLostStoreDocumentUrls` incluida la tienda que solo pierde `canSell`). Agregar el caso "sin claves válidas no sube la generación".
- Al pasar los tests: cerrar la nota de `spec.md:811` (a).

## Documentación

- `tasks.md`: `Estado` de la etapa 8 actualizado; casilla de `DELETE_DOCS` sigue sin marcar (faltan los tests).
- `spec.md`: sin cambios nuevos (la nota de límites ya está).
- Sin cambios en `refactor-log` (no hay UI) ni en `audits/*.md`/`docs/*.md`.
