# Etapa 7, tests, vuelta 1 (2026-12-08)

**Resultado: CON OBSERVACIONES.** Todo lo de la etapa pasa y no se encontró ningún error en el código de la app. Las observaciones son tres fallos de tests viejos que ya fallaban antes de la etapa (sección "Fallos ajenos") y una anotación menor. La etapa pasa a `lista para QA manual`.

## 1. Tests arreglados (los rompía la etapa)

| Archivo | Qué se cambió | Antes / ahora |
|---|---|---|
| `__tests__/features/offline/offline-bootstrap.test.tsx` | Se monta dentro de `ConnectivityHarness` (un `ConnectivityContext.Provider` real cuyo estado controla el test). `fireOnline()` ahora es "la conexión volvió": `offline` y luego `online` en el proveedor, no el evento `online` suelto. | 9 fallaban / 41 pasan (34 de antes + 7 nuevos) |
| `__tests__/features/offline/offline-bootstrap.throttle.test.tsx` | Igual (mismo arnés). | 1 fallaba / 9 pasan |
| `__tests__/features/layout/private-shell.test.tsx` | Se mockean `connectivity-provider` y `offline-queue-provider` (sin esto arrastraban `next/navigation` real y fallaba la carga: "Export named 'notFound' not found"). | no cargaba / 11 pasan (10 + 1 nuevo) |
| `pos-page-content-{lazy-mount,offline,sale-event,shortcuts,store-change}.test.tsx` | El mock huérfano de `use-offline-order-sync` pasa a mockear `use-offline-queue` (`usePosOfflineQueue` y `useOfflineQueue`), que es lo que lee la página ahora. | 10 / 13 / 4 / 14 / 7 pasan (store-change con 1 test nuevo) |
| `pushRecentSynced` con `null` | No había ningún test viejo de `pushRecentSynced` (grep en `__tests__` y `features/**/__tests__`); el único llamador contempla `null` (revisión de código 2). Cubierto por los tests nuevos. | n/a |

Archivo nuevo de apoyo: `__tests__/helpers/connectivity-harness.tsx` (arnés de conectividad: `ConnectivityHarness`, `setHarnessConnectivity`, `simulateConnectionBack`) y `__tests__/helpers/offline-queue-fixtures.tsx` (ventas y operaciones en cola, ítems subidos y un contexto de cola armado a mano).

## 2. Tests nuevos

| Archivo | Casos |
|---|---|
| `__tests__/features/offline/decide-connectivity.test.ts` (4) | `onLine` falso gana a cualquier ping; red con ping caído es `unreachable`; ping bien es `online`. |
| `__tests__/features/offline/health-route.test.ts` (6) | `GET` y `HEAD`: 204, sin cuerpo, `Cache-Control: no-store`; `dynamic = 'force-dynamic'`; respuesta nueva por llamada; `ok` verdadero. |
| `__tests__/features/offline/connectivity-provider.test.tsx` (29) | Arranca `online`; ping `HEAD /api/health` con `no-store` y señal; ping bien / estado de error / falla / sin red al arrancar; tope de 8 s (un temporizador por ping, se limpia al responder o fallar, vencido aborta y da `unreachable`); eventos `offline` (inmediato, sin ping), `online` (hace ping), foco; pings solapados comparten uno; `checkNow` devuelve el estado; **`offline` durante un ping en vuelo gana** (ping bien, ping que falla, y solo cambió `navigator.onLine` sin evento); sondeo de 20 s (sin intervalo si está `online` y la cola vacía, arranca si no está `online`, sin red no manda pedidos, `setWatchActive` lo mantiene/lo apaga, sin intervalos apilados); al desmontar quita todo y un ping tardío no rompe; `useConnectivity` sin proveedor sigue al navegador. |
| `__tests__/features/offline/use-is-online.provider.test.tsx` (4) | `useIsOnline` dentro del proveedor es `status === 'online'`; `unreachable` es falso aunque `navigator.onLine` sea verdadero. (Los 6 de `use-is-online.test.tsx`, sin proveedor, siguen pasando.) |
| `__tests__/features/offline/derive-offline-status.test.ts` (15) | Prioridad `needsLogin > rejected > pending > synced > offline > idle` (cada par), conteos (ventas + operaciones, `failed`/`syncing` son pendientes, `requires_review` es rechazada), ventana de 6 s de "sincronizadas", "de otro usuario" como número. |
| `__tests__/features/offline/derive-offline-readiness.test.ts` (13) | Sin sesión / sin precarga (`preparing` con red, `notReady` sin ella), listo, tienda que no puede vender no se exige, tienda faltante o saltada con su nombre, cada `reason` (`saveData`, `error`, `access`, `closing`) cuenta como faltante. |
| `__tests__/features/offline/use-offline-readiness.test.tsx` (7) | No lee con el panel cerrado; lee sesión y precarga del dueño de la sesión; faltante nombrado; sin sesión; relee con `OFFLINE_REFRESH_DONE_EVENT`; una lectura que falla no rompe; desmontado ignora el evento. |
| `__tests__/features/offline/use-offline-status.test.tsx` (3) | Conectividad junto al estado; el verde "sincronizado" **vuelve solo a `idle`** al cerrarse su ventana; ya vencido arranca en `idle`. |
| `__tests__/features/offline/recent-synced.test.ts` (13) | `pushRecentSynced`: primero, orden (más nuevo primero), mismo id sin duplicar, **tope 20**, **24 h** (cae lo viejo; justo 24 h entra), dueño distinto, escritura fallida igual devuelve la lista; **`isCurrent`**: falso antes de escribir → `null`, no escribe y no recrea la base; el cierre termina **durante la lectura** → no escribe; sin `isCurrent` escribe. `readRecentSynced`: vacío, filtro y tope. |
| `__tests__/features/offline/offline-queue-provider.test.tsx` (24) | **Una sola instancia** (dos consumidores, una sola subida); `usePosOfflineQueue` = cola + `setActiveStoreId`; sin proveedor, cola vacía; **sin tienda activa (`'any'`)** sube ventas de dos tiendas y operaciones de otra; lo de otro usuario espera; **con tienda activa (`'selected'`)** solo esa tienda, y al soltarla (`null`) sube el resto; **`needsLogin`**: respuesta "no autenticado" lo marca y la venta queda `failed` (no rechazada), una subida buena lo limpia (también la marca de la revalidación), **descartar la última lo limpia**, `markNeedsLogin`/`clearNeedsLogin`, **`clearNeedsLogin` no borra el `needsLogin` de una subida**; `recentSynced`/`lastSyncedAt` tras subir una venta y una operación de caja, se guarda en el aparato con el dueño, se lee al montar, una rechazada no figura; evento `POS_SALE_COMPLETED_EVENT`; **cierre de sesión durante `pushRecentSynced`** (durante la lectura y durante la búsqueda del dueño de una venta sin dueño): no se escribe ni se recrea la base, y sin cierre sí se escribe; `setWatchActive` sigue a "hay algo en cola" (incluido lo de otro usuario). |
| `__tests__/features/sales/use-offline-order-sync.store-scope.test.tsx` (12) | `isMySale` / `isMyOperation` vistos por `orders`, `cashShiftOperations` y `waitingOtherOwner`: `'selected'` (por defecto y explícito) y `'any'` (todas las tiendas, la venta sin dueño cuenta como mía, otro usuario espera); cambio de alcance en caliente; qué se sube con cada uno; `onItemSynced` (dueño, datos, venta sin dueño → `null`, operación de caja, venta fallida no, **cierre durante la petición: se borra pero no se avisa**). |
| `__tests__/features/sales/select-sync-candidates.store-scope.test.ts` (9) | `selectSyncCandidates` y `selectCashShiftOperationCandidates` con `'selected'` y `'any'`: lo de otro usuario espera, `'any'` ignora la tienda elegida, sin tienda, sin usuario, en revisión nunca se sube ni se cuenta. |
| `__tests__/features/sales/is-not-authenticated-message.test.ts` (5) | Los tres mensajes (`ORDER`, `CASH_REGISTERS`, `AUTH`) se reconocen; `undefined`, vacío y otros no; una sesión vencida es reintento (no rechazo) para ventas y para operaciones de caja. |
| `__tests__/features/offline/offline-status-indicator.test.tsx` (13) | Cada estado con su texto accesible, `data-state` y número (pendiente singular/plural, sincronizado, rechazadas, `needsLogin` con y sin cola), prioridad con `offline`, el panel no se monta hasta el primer clic y se abre/cierra. |
| `__tests__/features/offline/offline-status-panel.test.tsx` (27) | Cerrado no pinta; conexión (3 estados) y preparación (4 textos); estado vacío; Pendientes (sin las rechazadas) con spinner "Subiendo"; Rechazadas con motivo, "Reintentar ahora" y "Descartar"; **descarte con el `storeId` de la propia venta** (y si el servidor lo rechaza, no se borra); Sincronizadas con número, total, aviso y enlace a la orden solo si la tienda está en la sesión guardada; operaciones de caja por tipo; "N de otro usuario"; banner de sesión vencida con enlace a entrar; datos guardados ("Actualizado hace…" / "Todavía no hay datos"); "Actualizar" pide la precarga y gira hasta el evento de fin; **deshabilitado con `offline` y con `unreachable`**; el botón de instalar está. |
| `__tests__/features/sales/pos-header-indicators.test.tsx` (6) | LED de red: `online` verde, **`unreachable` ámbar**, `offline` gris; sigue los cambios; sin proveedor sigue al navegador; los otros dos LED siguen. |
| `__tests__/features/offline/offline-bootstrap.test.tsx` (+7) | Un evento `online` suelto ya no hace nada; `unreachable → online` cuenta como "volvió"; `online → offline` no revalida ni precarga; `onExpired` llama `markNeedsLogin` (cada vez; el aviso, una por montaje); una revalidación respondida sin vencimiento llama `clearNeedsLogin`; sin respuesta o cortada no lo llama. |
| `__tests__/features/layout/private-shell.test.tsx` (+1) | `ConnectivityProvider` envuelve a `OfflineQueueProvider`, y el bootstrap y el encabezado están dentro de los dos. |
| `__tests__/features/sales/pos-page-content-store-change.test.tsx` (+1) | La página le pasa su tienda al proveedor (`setActiveStoreId(store)`), la sigue al cambiarla y manda `null` al desmontarse. |

No hay `*.dbtest.ts` en esta etapa (todo lo de la etapa es del aparato).

## 3. Corridas

- `bun test <archivo>` uno por uno (cada uno en su proceso) sobre los 24 archivos tocados o creados: **todos 0 fallos** (unos 215 tests entre nuevos y arreglados).
- Archivos del área, uno por uno (120: todo lo que tiene `offline`, `pos-page-content`, `private-shell`, `pos-startup`, `use-pos-top-products`, `plan-offline`, `payment-methods` en la ruta, sin `*.integration.test.ts`; se excluyó `offline-replay.integration.test.ts` a mano): **118 pasan; fallan 2**, los dos de `stores/` (`branch-payment-methods.actions.test.ts` y `branch-payment-methods-collection-data.action.test.ts`), ya conocidos de antes (nota de la etapa 6). Incluye los "siguen pasando" de la etapa: `offline-order-sync-sale-event`, `offline-cash-shift-sync`, `offline-queue-rules`, `plan-offline-sync`, `offline-cash-shift-components`, `pos-startup-context*`, `pos-payment-methods*`, `use-pos-top-products`.
- `bun run test:db`: **no ejecutado** (`TEST_DATABASE_URL` no está definida; la etapa no tiene dbtests).
- `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre los 24 archivos: 0 errores, 0 avisos.

## 4. Fallos ajenos a la etapa (informe, sin arreglar)

Comprobado con un `git worktree` desechable en el commit `4ace8ba5c` (HEAD, sin los cambios sin commitear de la etapa 7; `node_modules` por junction, con variables de Supabase falsas; el worktree se borró y `node_modules` quedó intacto). Los mismos tests fallan igual allí:

| Test | Fallos hoy | Fallos en HEAD sin la etapa | Causa probable |
|---|---|---|---|
| `use-my-cash-shift-seed.test.tsx` | 1 ("Obligatorio" recordado + el arranque falla entero…) | 1 (el mismo) | Del arranque del POS (commit `e6fdd2d8a`, tienda recordada); la etapa no toca `pos-startup-context`. |
| `order-detail-fulfillment.test.tsx` | 2 | 2 | Cambio de interfaz de la entrega de la orden (`2b3e3b795`); la etapa no toca órdenes. |
| `balance-components.test.tsx` (3) y `balance-page-guard.test.tsx` (2) | 5 | 5 | Texto/estructura del Balance cambiados (por ejemplo "Balance general" ya no aparece donde el test lo busca); la etapa no toca `cash-registers`. |
| `supplier-payment-surfaces.test.tsx` | 4 (en la corrida con `bun test` sobre este árbol) | 4 | Pantalla de cajas: fila "reservados" (`491467210`). |
| `balance-filters`, `balance-flow`, `build-balance-csv`, `compute-balance-result` | 0 | 0 | Pasan. |
| `features/sales/__tests__/order-permission-gating.test.ts` y `refund-cancelled-order.test.ts` | 2 y 1 | no se corrió en el worktree (ver aviso) | **Importan `vitest`** (`vi.mock`): bajo `bun test` los mocks no se aplican. Código real: `db.inventoryMovement` no definido y consultas de Prisma sin registro. No dependen de nada de la etapa (cero cambios en `features/sales/{services,data,actions}`). |
| `branch-payment-methods*.test.ts` | 1 y 1 | 3 y 2 (entorno falso) | Ya anotados en la etapa 6. |

**Aviso importante:** `order-permission-gating.test.ts` (y probablemente `refund-cancelled-order.test.ts`) está escrito para vitest, no se mockea bajo `bun test` y **llega a consultar la base real** (error de Prisma "No record was found for a query" al correrlo). Esas dos corridas son de solo lectura (`findOrThrow`), pero el archivo no está en un `*.integration.test.ts` ni en un `*.dbtest.ts`, y `bun run test` sin filtro lo incluye. Conviene decidir si se migran a `bun:test` o se renombran (fuera del alcance de la etapa).

## 5. Hallazgos

Ninguno bloqueante ni importante.

1. **menor** `features/sales/utils/classify-cash-shift-sync-error.ts` y `classify-sync-error.ts`. Cada clasificador reconoce como "reintento" solo el mensaje de **su** acción: las operaciones de caja no reconocen `ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED` ni `AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED` (irían a "revisión"), mientras que `isNotAuthenticatedMessage` sí reconoce los tres para marcar `needsLogin`. Hoy es inalcanzable (`syncOfflineCashShiftOperationAction` responde siempre con el mensaje de cajas) y el test lo deja escrito así. Propuesta: nada ahora; si algún día la acción de cajas pasa por otro `requireAuth`, usar `isNotAuthenticatedMessage` en los dos clasificadores.
2. **menor** `features/offline/data/offline-snapshots.data.ts` (`queue:recentSynced`). Es un solo registro `kv` con dueño: si en el mismo aparato sube algo otra cuenta, la lista de la primera se pisa (ya la borra `clearSnapshotsIfOtherOwner` al entrar la otra). Es coherente con el diseño; anotado por si "Sincronizadas" se espera por cuenta.
3. **menor** (heredada de la revisión de código) `revalidate-offline-access.ts:90`: `payload` nulo sin error devuelve `answered`, lo que limpia la marca de `needsLogin`. Hoy el servidor no lo produce. Sin test (no se puede provocar sin tocar el servicio).

## 6. Preguntas para el usuario

Ninguna de producto. Una de criterio: ¿se migran a `bun:test` (o se dejan fuera del runner) `order-permission-gating.test.ts` y `refund-cancelled-order.test.ts`, que usan `vitest` y tocan la base real? Recomiendo migrarlos en una tarea aparte.

## 7. Prueba manual (la hace el usuario)

Siempre con `bun run build && bun start` (el service worker no se registra con `bun dev`). Chrome, DevTools abierto. Usuarios: **dueño** (`D`) con dos tiendas A y B y turnos de caja en A; **empleado** (`E`) con `can_create_orders` y sin `can_update_orders` en A. Para forzar "sin conexión" usar Network → "Offline"; para "sin red real" (Wi-Fi sin salida) ver el paso 12.

**Indicador en cada estado (encabezado, a la izquierda de la campanita)**

1. Entrar como `D` con conexión y sin pendientes, en `/es/dashboard`. Esperar un minuto (precarga). Ver: el ícono de nube apagado (ghost), **sin número**; al pasar el mouse, "Sin pendientes".
2. Network → Offline. Ver: el ícono pasa a nube tachada gris y el texto "Sin conexión · lo que hagas se guarda y se sube solo".
3. Ir a `/es/stores/A/new-sale` (offline), vender en efectivo. Ver: el indicador se pone **ámbar con "1"** ("1 pendiente de subir"); la barra ámbar de la cola del POS también dice 1.
4. Hacer una segunda venta: "2 pendientes de subir".

**Panel y cola global fuera del POS**

5. Con las 2 ventas en cola y sin red, salir del POS a `/es/dashboard` (menú). Ver: el indicador **sigue ámbar con "2"**. Tocarlo: se abre el panel lateral con "Estado sin conexión": línea "Sin conexión" y debajo "Listo para trabajar sin conexión" (o lo que falte), sección **Pendientes** con las dos ventas (hora, total, medio de pago, estado), "Datos guardados · Actualizado hace…" con el botón "Actualizar" **deshabilitado** (tooltip "Necesita conexión") y el botón "Instalar la app" si el navegador lo ofrece (o las instrucciones en iPhone).
6. Network → Online **sin salir de `/dashboard`**. Ver, en menos de ~25 s (sin tocar nada): las dos ventas suben solas, el indicador se pone **verde "Se subieron 2"** unos 6 s y vuelve a gris. Abrir el panel: sección **Sincronizadas** con "Venta #N", el total, "Revisá la orden por si tiene avisos." y el enlace "Ver la orden" que abre `/stores/A/orders/<id>`. Repetir con una venta hecha en la tienda **B**: sube desde `/dashboard` aunque sea de otra tienda del mismo usuario.
7. Dentro del POS de A con una venta de B en cola: solo sube la de A; la de B queda "esperando" en la barra del POS. Al salir del POS, sube la de B.
8. Forzar una venta **rechazada** (encolar una venta sin red, borrar el producto desde otra sesión, volver a la red). Ver: el indicador **rojo con el número de rechazadas** ("1 rechazada: revisala"); el panel muestra la sección **Rechazadas** con el motivo en lenguaje claro, "Reintentar ahora" y "Descartar". Con `E` (sin `can_update_orders`): "Descartar" falla con un aviso y la venta sigue ahí. Con `D`: "Descartar" pide confirmar, descarta y la venta desaparece de la lista; con la lista vacía el indicador vuelve a gris.
9. Un turno de caja abierto/cerrado sin conexión (tienda A en modo cajas): sube y figura en Sincronizadas como "Apertura de turno" / "Cierre de turno · $X".

**Sesión vencida con pendientes**

10. Con una venta pendiente (sin red), cerrar sesión desde **otra pestaña o aparato** (o borrar las cookies `sb-*-auth-token*` en Application → Cookies) y volver a la red. Ver: el indicador **rojo** "Tu sesión venció: entrá de nuevo para subir 1 pendiente"; el panel arriba muestra el banner rojo con el enlace "Entrar de nuevo"; la venta **no** pasa a "Rechazada" (sigue en Pendientes). Entrar de nuevo con la misma cuenta: la venta sube sola y el rojo desaparece. Variante: con la cola **vacía** y la sesión vencida, el aviso aparece al volver el foco (la revalidación) y se va solo al entrar de nuevo desde otra pestaña y volver a esta (sin recargar).
11. Entrar con **otra** cuenta en el mismo aparato con la venta de la primera aún en cola: el panel dice "1 operación de otro usuario esperando…" y no se sube. Volver a la primera cuenta: sube.

**Cierre de sesión con pendientes (no cambió en esta etapa, pero comparte la cola)**

12. Con una venta pendiente, cerrar sesión desde el menú: aparece el aviso con la cantidad; "Cerrar sesión igual" cierra. Application → IndexedDB: `lanzate_offline` **no existe** (no se recrea con la lista de "sincronizadas") y `lanzate_pos` conserva la venta. Es el caso de la carrera de `recentSynced`: hacerlo justo mientras sube una venta (con red lenta) y comprobar que `lanzate_offline` no reaparece.

**`unreachable` (hay red pero el servidor no contesta)**

13. Chrome DevTools → Network → clic derecho en un pedido a `/api/health` → "Block request URL" (o pestaña "Network request blocking" → agregar `*/api/health*`). Recargar y esperar hasta 20 s. Ver: el ícono pasa al estado sin conexión (gris); en el panel la línea dice **"Hay red, pero no llegamos al servidor"**; en el POS el LED de **Red** queda **ámbar** (no gris) y los botones de solo lectura de los inicios se deshabilitan. Cobrar en el POS en este estado: la venta va a la cola.
14. Quitar el bloqueo: en ≤ 20 s el estado vuelve a "Con conexión" solo (el sondeo corre mientras no está `online`).
15. Con **red lenta**: Network → Throttling → "Add custom profile" con latencia ≥ 9000 ms. Ver que el ping de `/api/health` (columna Status "(canceled)") se corta a los **8 s** y el estado queda `unreachable`; con latencia de unos 3000 ms (por debajo del tope) debe seguir en "Con conexión". Volver el throttling a "No throttling" y comprobar que se recupera.

**Costo del sondeo**

16. Sin pendientes y con conexión: Network, filtrar por `health`. Ver: un pedido al cargar, uno por cada vuelta del foco a la pestaña, y **ninguno periódico**. Con una venta en cola (offline y vuelta a la red mientras no sube, por ejemplo con el bloqueo del paso 13): un pedido a `/api/health` **cada 20 s**.
17. Sondeo de la cola cada 5 s: con `D` logueado en cualquier pantalla privada, Performance monitor (Ctrl+Shift+P → "Show Performance monitor") y Application → IndexedDB. Cada 5 s hay lecturas locales de `lanzate_pos` y un lock `lanzate-offline-sync`; **sin red no sale ningún pedido** y con red y cola vacía tampoco (salvo que la sesión esté vencida: ahí `getSession` puede intentar renovar el token cada 5 s mientras haya cola). Anotar el uso de CPU en un aparato modesto (celular): si con la cola vacía se nota gasto o batería, avisar (es el hallazgo 7 de la revisión, para medir en la etapa 8).

**Varios dispositivos y pestañas**

18. Dos pestañas de `D` abiertas con una venta pendiente y red: sube **una sola vez** (una sola venta en Ventas, sin duplicados ni error falso). Cerrar una pestaña y comprobar que la otra sigue subiendo.
19. Celular (Chrome Android o emulación): el indicador entra en el encabezado sin tapar la campanita; el panel se abre como cajón desde abajo con el botón de cerrar arriba a la derecha y se puede desplazar.
20. iPhone, Safari (sin instalar e instalada): el indicador y el panel se ven y cambian de estado al apagar la red (modo avión); "Instalar la app" muestra las instrucciones.

**Visual y textos**

21. Cada estado tiene un texto (nunca solo color): leer el tooltip en gris, ámbar, verde y rojo. Revisar contraste en tema oscuro y claro, y los textos en inglés (`/en/...`): "Pending", "Rejected", etc. según `offline.status.*`.
22. Con el POS: el cajón "Ventas sin subir" (la barra ámbar) se ve y se usa igual que antes (la lista es la misma que la del panel), incluido "Reintentar ahora" y "Descartar".

**Sin conexión en el navegador (modo avión)**

23. Con el modo avión real del sistema (no solo Network → Offline): el indicador debe pasar a "Sin conexión" de inmediato (evento `offline`), y al volver el Wi-Fi pasar a "Con conexión" cuando el ping contesta (hasta unos segundos).

## 8. Archivos tocados

Tests nuevos: ver sección 2. Tests modificados: `__tests__/features/layout/private-shell.test.tsx`, `__tests__/features/offline/offline-bootstrap.test.tsx`, `__tests__/features/offline/offline-bootstrap.throttle.test.tsx`, `__tests__/features/sales/pos-page-content-{lazy-mount,offline,sale-event,shortcuts,store-change}.test.tsx`. Ayudas nuevas: `__tests__/helpers/connectivity-harness.tsx`, `__tests__/helpers/offline-queue-fixtures.tsx`. Informe: este archivo. No se tocó código de la app.
