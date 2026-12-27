# Revisión del plan, vuelta 1

Informe de `feature-plan-reviewer` (vuelta 1), guardado por el coordinador (el revisor no escribió el archivo).
Plan revisado: `spec.md` y `tasks.md` de esta carpeta, contra `planning/requirements.md` y el código real.

**Resultado: BLOQUEADO**

## Cobertura de requisitos

| Req | Spec | Etapa | Estado |
|---|---|---|---|
| 1 Manifest, íconos, tema | 3.4, 10.3 | 1 | Cubierto |
| 2 Botón de instalar e instrucciones iOS | 4.11, 6.1 | 1 | Cubierto |
| 3 Pantalla "sin conexión" | 4.3, 6.1 | 2 | Cubierto |
| 4 POS y cajas en frío con la cola | 4.5 a 4.7, 4.2 | 2, 3, 4 | Cubierto, con hallazgos 3, 5 y 6 |
| 5 Conflictos: aceptar y marcar | 7.3, 10.7 | 7 (solo visibilidad) | Cubierto en el servidor, ver hallazgo 11 |
| 6 Dos inicios en solo lectura | 4.3, 6.2 | 2, 6 | Cubierto, con hallazgos 2 y 4 |
| 7 "Actualizado hace X" | 6.2 | 4, 6, 7 | Cubierto, con hallazgo 4 |
| 8 Precarga tras iniciar sesión | 4.5, 4.6 | 3 | Cubierto |
| 9 "Todavía no hay datos guardados" | 4.6, 6.1 | 4, 6 | Cubierto |
| 10 Cierre de sesión | 4.8 | 5 (y 2/3 por el watcher) | **Roto en el modo sin red, hallazgo 1** |
| 11 Navegadores | 10.5 | 8 | Cubierto |
| 12 Estado pendiente/sincronizado/rechazado | 7 | 7 | Cubierto, ver hallazgo 5 |
| 13 Revalidar permisos | 4.7 | 5 | Cubierto |
| 14 Nada se rompe, tienda pública igual | 3.3, 10.3 | todas | Con riesgos, hallazgos 2, 4 y 12 |

No falta ningún requisito. Ninguna decisión ✅ está reinterpretada, salvo lo que marca el hallazgo 5.

## Lo verificado

- **`experimental.useOffline` rompe la cola: confirmado.** `useOffline.md` dice que navegaciones, prefetch y Server Actions "wait for the next connectivity check" y se reintentan; no rechazan, y la cola depende de que rechacen. `offline-support.md:139`: recargar sin red sigue fallando. La decisión 10.1 es correcta.
- **La cola guarda `userId` y `storeId`: confirmado** (`offline-queue.types.ts:104,107` y `:256-262`; `select-sync-candidates.ts:21-27` filtra por ambos; `storeId` opcional en ventas viejas).
- **`getQueueOwnerId`** es solo `getSession()` (`get-queue-owner-id.ts:14`). Sin respaldo, `pos-checkout-form-content.tsx:292` guarda `'unknown'`. Es un problema real, con matices (hallazgos 6 y 7).
- **Proxy:** el matcher (`proxy.ts:163`) no excluye `sw.js` ni `manifest.webmanifest`; la modificación es necesaria. `/api/*` ya está excluido. `/offline` no está en `PROTECTED_ROUTES` (`routes.ts:19`). Los PNG de `public/pwa/` ya están excluidos por extensión.
- **Prisma y variables de entorno:** sin cambios. Duda menor: `findUserPosStoresData` (`find-user-pos-stores.data.ts:29-50`) no selecciona `ownerId`; el plan lo prevé (4.1) y lo avisa a Arturo.
- **Vercel:** `vercel.json` solo tiene crons. Generar `public/sw.js` en el build es práctica conocida. Hay que probar que Bun y `Bun.build` estén disponibles en el build de Vercel (probable). El plan B de `buildCommand` está bien identificado. Sin `deploymentId` no aparece `?dpl=`; ignorar la query es inocuo.
- **Manifest como ruta:** es correcto que `app/manifest.ts` en la raíz se enlaza en todo. `app/manifest.webmanifest/route.ts` puede chocar por nombre con la convención de metadata: verificar en el primer build y, si molesta, usar otra ruta (por ejemplo `app/pwa/manifest/route.ts` más `metadata.manifest`).

## Hallazgos

**1. bloqueante: `spec.md:325`, 10.4 y etapa 5 (prueba manual 4): el cierre local sin red no funciona.**
`supabase.auth.signOut({ scope: 'local' })` no borra la sesión sin red en la versión instalada. `node_modules/@supabase/auth-js` 2.89, `GoTrueClient._signOut` (`:2145-2175`): si hay `access_token`, llama primero a `admin.signOut` por red; ante un error que no sea 401, 403 o 404 (un `AuthRetryableFetchError` sin red), devuelve el error **antes** de `_removeSession()`. Resultado: el cierre sin red devuelve error y la sesión queda en el aparato; después se borrarían los datos con la sesión todavía válida, o se dejaría la sesión viva.
Propone: si `signOut` devuelve error o `navigator.onLine` es falso, borrar a mano las cookies `sb-*-auth-token*` (incluidos los fragmentos `.0`, `.1`) y las claves de auth en `localStorage`; después `clearOfflineData`; un test sobre ese camino; actualizar 10.4.

**2. importante: `spec.md:222`, 4.3: el service worker debe pasar la redirección como `fetch(event.request)`.**
Las navegaciones llevan `redirect: 'manual'`. Responder con `respondWith` a una navegación con una `Response` con `redirected === true` (por ejemplo la de `fetch(url)`) falla ("redirected response used for a request whose redirect mode is not follow"). Pasa cuando la sesión venció (el proxy redirige a login) o con `/dashboard` sin prefijo de idioma.
Propone: network-first usa `fetch(event.request)` y devuelve tal cual la `opaqueredirect`; `isCacheableDocumentResponse` descarta `type === 'opaqueredirect'` y estado 0; `PRECACHE_DOCS` usa siempre URLs finales con idioma; un caso en `sw-handlers.test.ts`. Al guardar con `cache.put` y servir con `match`, usar `ignoreVary: true` (Next responde con `Vary: RSC, Next-Router-State-Tree, ...`).

**3. importante: `spec.md:243` y 4.8: sin cierre ordenado de la precarga ni de IndexedDB quedan datos del usuario que cerró sesión.**
Si el cierre ocurre mientras corre `runOfflinePreload`, las escrituras pendientes vuelven a crear `lanzate_offline` (sesión, email y catálogo del usuario que se fue). `indexedDB.deleteDatabase` queda bloqueado mientras haya conexiones abiertas (otra pestaña o la propia capa de datos); no hay manejo de `onversionchange`.
Propone: que `clearOfflineData` marque un "cerrando" que aborte la precarga y las escrituras; que `offline-storage.data.ts` cierre su conexión en `onversionchange`; esperar o reintentar el `blocked`; un test de ese orden (precarga en curso, luego logout).

**4. importante: `spec.md:437` y etapa 6: `isDocumentFromCache` compara la hora del servidor con la hora del aparato.**
Si el reloj del aparato adelanta más de 60 s, los inicios muestran "copia guardada · solo lectura" **con conexión**, lo que viola el requisito 14. El servidor ya reconoce el problema: `OFFLINE_CLOCK_TOLERANCE_MS` (`resolve-offline-moment.ts`). El test de la etapa solo cubre `renderedAt` en el futuro.
Propone: que el service worker marque cuándo sirve una copia guardada (cabecera propia al reconstruir la `Response`, o un `postMessage` al cliente); que el cliente use esa señal y no la diferencia de relojes; que "actualizado hace X" use esa marca o corrija la diferencia de relojes.
Menor relacionado: el HTML de `/dashboard` solo se renueva en navegaciones completas o en precargas de más de 6 h; quien usa la app todo el día sin recargar verá en frío datos viejos (bien rotulados). Sumar renovación al volver el foco.

**5. importante: `spec.md:335`, 4.9 y etapa 7: el reparto de tienda de la cola global no está resuelto y la prueba manual lo contradice.**
Hoy `useOfflineOrderSync(storeId)` solo se monta en el POS (`pos-page-content.tsx:136`). Con `storeId = null`, `select-sync-candidates.ts:27` hace que **ninguna** venta con `storeId` sea "mía". Mover el hook a `PrivateShell` con `'selected'` no sube nada fuera del POS, y el plan no dice cómo el POS le pasa la tienda elegida al proveedor. La prueba manual 4 de la etapa 7 solo pasa con la opción (a) de D1, pero la etapa se implementa con `'selected'`. Además (a) cambia la decisión del 2026-10-26 ("solo con esa tienda seleccionada"), que es del usuario; el requisito 12 pide visibilidad, no subida global.
Propone, antes de la etapa 7: cerrar D1 con el usuario; o dejar la sincronización en el POS y que el proveedor global solo lea el estado; y describir el mecanismo (por ejemplo `setActiveStoreId` en el contexto).

**6. importante: `spec.md:305`, 4.7: la condición del respaldo de dueño es débil.**
"No hay conexión" debe incluir el estado `unreachable` (hay wifi, no hay salida: el caso real de "internet mentiroso"). `getSession()` con refresh pendiente puede tardar mucho, y `getQueueOwnerId` es el primer `await` del arranque del POS (`pos-startup-context.tsx:93`).
Propone: un tope de tiempo (unos 3 s) a `getSession`; validar que el `user.id` de la cookie `sb-*` coincida con `record.ownerId`, y no solo que exista la cookie (si no, se podría heredar el dueño de otra cuenta si el registro quedó de un cierre anterior).

**7. importante: etapa 3: no hay test para el aislamiento entre usuarios.**
`readSnapshot` (ignora dueño o `schema` distinto), `clearSnapshotsIfOtherOwner`, `catalog-memory` y `run-offline-preload` no tienen test. El proyecto no tiene `fake-indexeddb` y el plan no suma dependencias.
Propone: sacar esas reglas a funciones puras (`isSnapshotUsable(record, ownerId, schema)`, selección de qué borrar) y testearlas, o un adaptador en memoria inyectable.

**8. importante: etapa 2 (y 4/6): no hay auditoría de lo que hace el HTML guardado al hidratarse sin red.**
`PrivateShell` monta la campanita, el asistente de IA, el onboarding y el resto; todo eso llama a Server Actions al hidratar. Sin `useOffline`, rechazan. Si alguna se espera en render, o no se captura, el `error.tsx` reemplaza la pantalla guardada.
Propone: una tarea explícita en la etapa 2 que liste las acciones que corren al montar el shell y los dos inicios y asegure que fallan en silencio sin red; criterio de terminado: la pantalla guardada se mantiene hidratada y sin error durante 30 s sin red.

**9. importante: etapa 2: el trabajo es más grande de lo estimado (2 jornadas).**
Son 13 tareas: el script de build con `Bun.build`, `sw-handlers` con dependencias inyectadas, el registro, el watcher, la pantalla offline y 5 archivos de test. Es la pieza de más riesgo (Vercel, Safari, hidratación).
Propone 3 jornadas, o partirla en 2a (service worker, build y registro) y 2b (pantalla offline, watcher y limpieza). Con 2 jornadas, las etapas 1 a 4 llegan justo al 18/12 sin margen. El corte propuesto (1 a 5 en el lanzamiento) es defendible solo en el mejor caso; sumar un buffer del 30 % (unas 3 jornadas).

**10. importante: etapa 2: la limpieza al cerrar sesión depende de un watcher, no de los caminos de cierre.**
La prueba 5 de la etapa 2 ("Cerrar sesión: `lanzate-docs-v1` vacío") solo funciona porque el cierre navega a una pantalla de `public-shell` y el watcher corre ahí. `AccountRemovedHandler` y otros navegan con retraso, y los caminos reales se cablean recién en la etapa 5.
Propone: dejarlo escrito así, y que `clearOfflineData()` sin parámetros sea `keepQueue: true` por defecto.

**11. menor: requisito 5 versus `classify-sync-error.ts:25-29`.**
El requisito dice "se acepta y se marca, nunca se pierde". El servidor acepta casi todo con avisos, pero producto o variante borrados, sin acceso y datos inválidos quedan "Rechazada" en el aparato (no se pierden, pero no se aceptan).
Propone: dejarlo escrito como excepción y confirmarlo con el usuario en el punto de control.

**12. menor: `spec.md:225`: el service worker también atiende `/_next/static` e imágenes en páginas de tienda en el mismo origen.**
Inocuo, pero el requisito 14 pide "sin cambios". Con subdominios no aplica. Propone anotarlo en 4.3 como excepción documentada.

**13. menor: cantidades y detalles.**
- `getQueueOwnerId` tiene 7 archivos llamadores (11 llamadas), no 8 (etapa 3).
- `PRECACHE_DOCS` de `operations` de **cada** tienda propia no tiene tope: poner uno (5, como la precarga).
- Cada despliegue baja ~2,5 MB (gzip) por usuario activo al instalar el nuevo service worker: anotar la cifra.
- Con `/_next/image` en stale-while-revalidate, las imágenes del catálogo sin red solo se ven si ya se vieron: anotarlo en las limitaciones de la etapa 8.

**14. menor: etapa 1: manifest enlazado sin service worker.**
Si la etapa 1 se mergea sola, la app instalada abre sin red con la pantalla del navegador. Conviene mergear las etapas 1 y 2 juntas, o decir en el criterio de la etapa 1 que no promete uso sin conexión.

## Lo que está bien

- Los caminos que escriben órdenes, pagos y reembolsos no cambian (revisados los llamadores de `createPosOrderAction`).
- El permiso de `getPosOfflineCatalogAction` copia el de `searchPosProductsAction`. No se guarda `cost`.
- Las lecturas no tienen transacciones ni bloqueos: sin riesgo de bloqueo cruzado con órdenes o stock.
- Cada etapa deja la app andando, salvo los matices de los hallazgos 5 y 10.
- Con los hallazgos 1, 5 y 8 resueltos, el orden de merge 1 a 8 funciona. La etapa 6 puede ir antes que la 5 pero necesita `saved-data-banner` de la etapa 4 (está dicho).

## Preguntas para el usuario

1. **D1 (alcance de tienda de la sincronización fuera del POS).** (a) subir todo lo del usuario desde cualquier pantalla; (b) subir solo con el POS abierto en esa tienda. Recomienda (a), pero revoca la decisión del 2026-10-26 y es del usuario. Debe contestarse **antes** de la etapa 7.
2. **D2 (corte antes del lanzamiento del 14 al 18/12).** Mantener etapas 1 a 5 como objetivo, avisando que las estimaciones son de mejor caso: con los hallazgos 8 y 9, unas 12 a 13 jornadas para las etapas 1 a 5, y 1 a 4 no entran seguro antes del 18/12. Alternativa: lanzar con 1 a 3 y el POS en frío después.

## Archivos tocados

Ninguno por el revisor (este archivo lo guardó el coordinador).
