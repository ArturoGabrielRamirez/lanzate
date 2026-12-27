# Etapa 5, revisión de código, vuelta 2

Revisión independiente (2026-12-08) de `git diff e3385a6b8..HEAD` limitado a la etapa 5, contra spec 4.7, 4.8, 10.4 y la tabla de casos. No reescribe `stage-5-code-review-1.md`.

Resultado: **CON OBSERVACIONES**. Estado de la etapa: `en revisión`.

Verificación: `bunx tsc --noEmit` sin errores en los archivos de la etapa; `bunx eslint` sobre `features/offline`, los cinco componentes tocados y los dos `*.data.ts` de la cola, sin avisos; `bun run test offline`: 75 archivos, 982 tests, 0 fallas.

## Hallazgos

1. **Importante, pérdida de ventas: la ventana entre contar `0` y borrar la cola es de hasta 8 s, no de milisegundos.** `use-offline-safe-logout.ts:97-109` cuenta, y recién en `runLogout` (`:63-77`) se llama a `clearOfflineData({ keepQueue: false })` después de esperar `logoutAction()`, que puede tardar hasta `LOGOUT_REQUEST_TIMEOUT_MS` (5 s). Con "wifi sin salida" (el caso para el que existe el tope) otra pestaña del POS puede encolar una venta en ese rato, y se borra junto con `lanzate_pos`. Propone: en `runLogout`, cuando `keepPendingQueue` es `false`, volver a llamar a `countPendingOfflineLogoutItems()` justo antes de `clearOfflineData` y pasar `keepQueue: true` si no devuelve `0` (así `keepQueue: false` solo ocurre con cero conocido en el momento de borrar). Un test con la cola que pasa de 0 a 1 durante la espera de la acción.

2. **Importante (paridad con 4.7), el tope de 5 min frena el evento `online` y se consume aunque la revalidación falle.** `offline-bootstrap.tsx:167-189`: `lastRevalidation = now` se fija antes de llamar y no se revierte si la acción rechaza o devuelve un error que no es `NOT_AUTHENTICATED` (por ejemplo, el primer foco con wifi sin salida). Cuando vuelve la red de verdad, `online` cae en la rama de "solo precarga" y los permisos no se revalidan hasta 5 min después. Propone: fijar `lastRevalidation` solo cuando `revalidateOfflineAccess` terminó con respuesta (que devuelva `boolean` o un estado), y que el evento `online` (y el paso de `offline` a `online`) ignore el tope; el tope queda para `focus` y `visibilitychange`. Hallazgo real: no es solo teórico, porque el caso "wifi sin salida y después vuelve" es el que el spec nombra.

3. **Importante (paridad con 4.7), la URL de la tienda perdida queda en la caché `docs`.** Alcance real, confirmado en el código: `revalidate-offline-access.ts:67-69` llama a `clearStoreSnapshots`, que borra solo `kv` y catálogo en IndexedDB. La precarga (`run-offline-preload.ts:313-323`) hace lo mismo y `listPreloadDocuments` (`:142-150`) solo agrega páginas. Queda guardada `/<idioma>/stores/<subdominio>` (empleado) o `/<idioma>/stores/<subdominio>/operations` (dueño que perdió `canSell`), con el HTML armado con el acceso anterior, y el worker la sirve sin red. No da permisos (el servidor revalida al subir), pero muestra datos de una tienda que ya no es suya, y el aviso dice lo contrario. Cómo cerrarlo, sin implementarlo:
   - Tipo nuevo `DeleteDocsMessage { type: 'DELETE_DOCS'; urls: string[] }` en `types/service-worker.types.ts` (con su respuesta `{ deleted: number }` en el mapa).
   - En `sw/sw-handlers.ts`, `case 'DELETE_DOCS'`: validar con `isOfflineLocale`/las mismas reglas de `precacheDocs`, borrar cada clave de `DOCS_CACHE` (y sus entradas en `META_CACHE`: `savedAt` y `serve`), y subir `docsGeneration` para que una descarga en vuelo de esa URL no la vuelva a guardar (consecuencia: una precarga en vuelo de otras páginas se descarta y la reintenta el bootstrap; es el mismo costo que `CLEAR_DOCS`).
   - Un solo helper en `features/offline/utils/` (por ejemplo `list-store-document-urls.ts`: de `{ subdomain, role }` y el idioma, las dos URL `stores/<sub>` y `stores/<sub>/operations`, para no depender del rol que tenía). Lo usan `revalidateOfflineAccess` (el nombre y el subdominio salen de `previousStores`) y el bucle de borrado de la precarga (`:313-323`), que hoy es el otro camino que pierde la tienda sin aviso.
   - Tests: tipo y handler del worker (con generación), `revalidate-offline-access.test.ts` (envía `DELETE_DOCS` con las dos URL) y la precarga.

4. **Menor, el diálogo se puede cerrar mientras el cierre corre.** `offline-logout-dialog.tsx` pasa `isPending` a `ConfirmDialog`, que deshabilita los botones, pero Esc o el clic fuera llaman a `onOpenChange(false)` y los tres llamadores hacen `logout.cancelLogout()` (`setOpen(false)`) con el cierre en curso: el diálogo desaparece y la sesión se cierra igual. Propone que `cancelLogout` no haga nada con `isPending` (o `busy.current`) verdadero.

5. **Menor, errores silenciados tras el éxito.** `use-offline-safe-logout.ts:80-84`: el `catch` también atrapa lo que lanzan `clearOfflineData` y los callbacks de navegación después de `settled = true`, y no hace nada (ni log). Propone un `console.warn` en esa rama, o sacar del `try` lo posterior a la acción.

6. **Menor, sin red con pendientes no hay aviso.** `plan-offline-logout.ts` devuelve `local` con `keepQueue: true` sin diálogo cuando `online` es falso, aunque haya pendientes (4.8 lista primero `pendingCount > 0` y después `online === false`, y la prueba manual 1 pide el aviso con la cantidad). La cola se conserva, así que no hay pérdida; falta decidir si la persona sin red también debe ver el aviso (ver pregunta 1). Queda anotado en el spec como decisión de la implementación.

7. **Menor, aviso de sesión vencida repetido.** `offline-bootstrap.tsx:180`: `onExpired` muestra el toast cada vez que pasan 5 min y vuelve el foco, sin límite. Propone una vez por montaje.

8. **Menor, `logout-button.tsx` no lo usa nadie** (solo el barrel `features/dashboard/components/index.ts`). Quedó cableado y probado pero no se ejecuta. Propone anotarlo (hecho en el spec) y decidir si se borra en otra etapa; no es bloqueante.

9. **Menor, doble disparo de `focus` y `visibilitychange`.** Al volver a la pestaña ambos eventos entran a `revalidateAndPreload`: el segundo cae en la rama del tope y llama a `preload()` mientras la primera revalidación sigue en vuelo; luego la primera vuelve a llamar a `preload()`. No corre dos precargas a la vez (`preloading`) ni dos completas seguidas (`shouldRunPreload` devuelve `fresh`), pero el comentario "revalida primero" no se cumple, y cada vuelta cuesta dos llamadas a `getOfflineSessionAction` (revalidación y precarga). Como la precarga también borra las tiendas perdidas, no se pierde el borrado; sí puede perderse el toast si la precarga reescribe el registro antes que la revalidación lo lea. Propone `revalidateAndPreload` con una promesa en vuelo compartida (si ya hay una, no hacer nada).

## Lo que se verificó y está bien

- **Hook, todos los caminos:** sin red → `finishLocally`, sin llamar a la acción; con red y respuesta → `hasError` no borra nada; rechazo o 5 s → cierre local; `localSignOut` que lanza → `onError`, cierra el diálogo y no toca nada más; conteo desconocido (`null`, también por el tope de 3 s) → diálogo y `keepQueue: true`; doble clic cubierto por `busy`; `isPending` se baja en `finally`. `keepQueue: false` solo sale de `planOfflineLogout` con `pendingCount === 0` (excepto el hallazgo 1).
- **Cuenta eliminada:** `danger-zone-container` y `AccountRemovedHandler` usan `clearDeviceAfterAccountDeletion` (borra la cola, `localStorage` y `sessionStorage`, después de `signOut`).
- **Cambio de cuenta sin cerrar sesión:** `revalidateOfflineAccess` ignora un registro de otro `ownerId` (`:63`), la precarga devuelve `owner-mismatch` y `clearSnapshotsIfOtherOwner` borra los registros ajenos al montar.
- **Época:** `revalidateOfflineAccess` la comprueba tras cada `await`; el guardado final no puede recrear `lanzate_offline`.
- **Caminos que terminan una sesión:** menú, `store-continue-actions` (con `handleSwitchAccountLogoutAction`), cuenta eliminada (dos archivos) y `logout-button` usan limpieza. Fuera de alcance, sin limpieza: `storefront-account-menu` (`handleStoreLogoutAction`, sesión de comprador en la tienda, donde no hay datos guardados) y los cierres del servidor (`ensure-db-user`, `close-other-sessions`), que cubre `OfflineSessionWatcher` en las pantallas públicas y no deben borrar por spec.
- Convenciones: imports con `@/`, `ConfirmDialog` y `Button` globales, textos en `es.json` y `en.json` con plural ICU, sin Prisma fuera de `*.data.ts` (los dos `*.data.ts` solo suman `onversionchange`).

## Documentación puesta al día

- `tasks.md`: línea `Estado` de la etapa 5 (en revisión, pendientes concretos).
- `spec.md`: siete entradas nuevas en "Lo que cambió al implementar".
- `agent-os/refactor-log.md`: fila de la etapa 5 (`OfflineLogoutDialog`).
- `agent-os/legal/06-propuesta-de-cambios-en-la-app.md`: sección 15, estado «anotado». Corresponde: la rama guarda en el navegador páginas, datos de tiendas, cola de ventas y claves `pos:*`, y fija cuándo se borran y que el cierre local no revoca la sesión del servidor. La sección propone el texto para Privacidad y Cookies.
- Sin cambios en `agent-os/audits/*.md` ni `docs/*.md`: ninguno cita el cierre de sesión ni lo guardado en el aparato.
- Falta (no es de un revisor): avisar a Arturo de los cuatro archivos de auth y perfil (`AccountRemovedHandler.tsx`, `store-continue-actions.tsx`, `danger-zone-container.tsx`, `user-avatar-menu.tsx`; más `logout-button.tsx` de dashboard).
