# Etapa 19 (Turnos sin conexión): revisión de código, vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-offline-shifts` desde `dev` v0.107.17, sin commits: la etapa es el diff del working tree (`supabase/.temp/` es ajeno).

## Resultado

**CON OBSERVACIONES.** El camino de ventas de todas las tiendas no cambia y el servidor respeta el orden de bloqueos de 4.0. Hay dos casos que pierden o duplican un movimiento de efectivo (hallazgos 1 y 2), y varios menores.

## Lo verificado sin hallazgos

- **Bandera apagada, o ninguna operación de turno en el dispositivo.**
  - `planOfflineSync` devuelve las ventas de `selectSyncCandidates` en el mismo orden.
  - `outstanding` queda vacío, así que `isWaitingOnCashShift` no frena nada.
  - `syncSale` es el cuerpo viejo, sin cambios.
  - `listPendingOrders` filtra las filas `kind: 'cash-shift-operation'`. Los lectores (selección, `getQueueStats`, banner, drawer, `retryNow`) pasan todos por esa función.
  - La base, el almacén y la versión no cambian.
  - `useMyCashShift` no carga ni guarda nada fuera de la bandera.
  - En `create-order-transaction.service.ts` solo cambia el objeto `offline` que se le pasa a `resolvePaymentCashShift`, que devuelve `null` antes de mirar nada en `DISABLED`.
- **Servidor.**
  - **Orden de bloqueos.** Los tres servicios toman: tienda → modo (solo la apertura) → empleado → sucursal → caja → insert; tienda → caja → turno; tienda → turno `SHARE`. Ninguno toma `FOR UPDATE` sobre filas de cajas.
  - **Lecturas nuevas.** `withConflictClosedAtData` y `findCashShiftByClientReferenceData` son lecturas simples y no agregan bloqueos.
  - **Idempotencia de la apertura.** Mira la referencia después de la tienda y otra vez bajo la caja `NO KEY UPDATE`. Dos subidas iguales a la vez se serializan en la caja, y la segunda ve la primera (READ COMMITTED). El único `[storeId, clientReferenceId]` cubre el resto.
  - **Choque.**
    - Por caja: `IN_USE` bajo el bloqueo.
    - Por persona: `getOpenCashShiftIdOfUserData`. Dos aperturas de la misma persona a la vez chocan en el índice, la cola reintenta y queda `CONFLICT`.
  - **"Sin cajas".** Responde `applied: false` sin error.
  - **Idempotencia del movimiento.** No puede descartar un movimiento legítimo idéntico: tendría que coincidir al milisegundo la hora del dispositivo de dos envíos distintos del diálogo.
- **D2.**
  - `hasOpenCashShiftsData`, `getBranchCashBlockersData` y `listOpenCashShiftsOfStoreData` usan `STILL_OPEN_CASH_SHIFT_WHERE`.
  - `autoCloseCashShiftService` cierra un `CONFLICT` sin tocar `lastClosedCash`.
  - Los tests de orden de bloqueos (9.1) pasan todos.
- **D3.** `recordMpReversalAdjustmentData` escribe el ajuste para un `CONFLICT` cerrado y no para uno sin cerrar.
- **`resolvePaymentCashShift`.**
  - Traduce la referencia antes del mismo `SHARE`. Una referencia desconocida da `CASH_SHIFT_UNKNOWN`.
  - `CONFLICT` sin cerrar devuelve `OPEN`; cerrado, `CLOSED` (ajuste tardío).
- **D1.**
  - La clave `pos:cashShift:<supabaseUserId>:<storeId>` usa el mismo id que la cola. En un dispositivo compartido, otro usuario no lee la copia, y las operaciones de turno se suben solo con `userId ===` el de la sesión (sin la excepción "legacy" de las ventas).
  - La copia se guarda en cada carga con turno y se borra cuando la carga llega sin turno, al encolar el cierre, o cuando la apertura no aplica o se quita de la cola.
- **Plan de la ronda.**
  - La apertura frena las ventas, los movimientos y el cierre de su turno, aunque esté en revisión.
  - El cierre espera las ventas y los movimientos de su turno hechos antes que él, también los que están en espera de reintento (`outstanding` sale de toda la cola del cajero, no solo de lo que toca en esta ronda).
  - Si la apertura se registra en una ronda y la reescritura con el id se corta, en la ronda siguiente las ventas y el cierre siguen con la clave `ref:` y el servidor la traduce.
- **Verificación.**
  - `bunx tsc --noEmit`: 0 errores.
  - `bunx eslint` sobre los 48 archivos: 0 errores y 1 aviso ya existente (`setIsMpQrPaid` en `pos-checkout-form-content.tsx`).
  - `bun run test cash-registers`: 55 de 57 archivos pasan. Fallan, a propósito:
    - `resolve-payment-cash-shift.test.ts`, caso "a shift in CONFLICT";
    - `pos-cash-shift-components.test.tsx:303`, porque la apertura manda ahora `clientReferenceId`. Este no estaba anotado en el spec y lo sumé.
  - `offline-order-sync-sale-event`, `offline-queue-rules`, `pos-cash-shift-branch-and-scan`, `pos-order-rules`, `pos-order-schema` y `pos-screen-pricing`: pasan.
- **Las fallas que el implementador dice ajenas** (los archivos con `vi.mock`, `fulfillment-action-buttons`, `mp-dynamic-qr-block`, `order-replay-side-effects` y los dos `branch-payment-methods*.action`) fallan igual en un `git worktree` de `dev` (c4a884cea), con el mismo error. Son ajenas.

## Hallazgos

1. **importante**: `features/cash-registers/hooks/use-close-cash-shift.ts:262` (y el cierre en línea de abajo).
   - **El caso.** Con conexión y un turno que el servidor ya conoce, el cierre va directo al servidor aunque la cola todavía tenga ventas o movimientos de ese turno sin subir. Pasa, por ejemplo, si volvió la conexión y la ronda de 5 s todavía no corrió.
   - **Qué pasa con las ventas.** Llegan como tardías (ajuste `LATE_OFFLINE_SALE`). Eso ya pasaba antes de esta etapa.
   - **Qué pasa con los movimientos.** Esta etapa permite encolar movimientos de un turno del servidor, y cada uno llega a un turno cerrado. `createOfflineCashMovementService` lo rechaza con `CASH_SHIFT_NOT_OPEN`, va a revisión, y lo único que se puede hacer es "Quitar": la plata salió del cajón y el movimiento se pierde.
   - **Qué propongo.** En el POS, si la cola tiene ventas u operaciones de ese turno (`cashShiftKeyOfItem` con `id:<shiftId>`), encolar también el cierre: el plan ya lo ordena después de ellas. Otra opción: no dejar cerrar hasta que se suban. Y, en cualquier caso, que el servicio offline acepte un movimiento con `createdAt` anterior al `closedAt` del turno, como una venta tardía, en vez de rechazarlo.
2. **importante**: `features/cash-registers/components/pos/cash-movement-dialog.tsx:157`.
   - **El caso.** Si `createCashMovementAction` tira una excepción (sin respuesta) con el navegador en línea, el movimiento se encola. Pero el envío pudo haber llegado y haberse registrado con la hora del servidor. Al subir, `findOfflineCashMovementDuplicateData` compara con la hora del dispositivo, que no coincide, y el movimiento queda **dos veces**.
   - **Por qué la apertura y el cierre no tienen este problema.** La apertura es idempotente por `clientReferenceId`, y un cierre repetido encuentra el turno cerrado.
   - **Qué propongo.** Encolar sin respuesta solo si el navegador dice que no hay conexión. Si no, mostrar el error y recargar el turno para que el cajero vea si quedó registrado. La otra opción es que la acción en línea reciba la misma hora del dispositivo (`occurredAt`) y la guarde como `createdAt`, así las dos copias coinciden.
3. **menor**: `features/sales/data/pending-orders-queue.data.ts` (pestaña con el código viejo).
   - **El caso.** Una pestaña que quedó abierta con el código anterior al despliegue lee las filas nuevas con su `listPendingOrders` sin filtro:
     - las cuenta como ventas en el cartel;
     - su drawer revienta al abrirse, porque lee `order.orderData.expectedTotal` (`TypeError`);
     - las intenta subir como venta. La acción vieja ya no existe después del despliegue, así que la excepción la deja `failed` con espera (no `requires_review`), y eso demora la subida en la pestaña nueva según el `nextRetryAt`.
   - **Alcance.** Solo pasa en tiendas con la bandera, en el mismo dispositivo y con las dos pestañas abiertas. No escribe nada malo en el servidor.
   - **Qué propongo.** Si se quiere evitar del todo, una base IndexedDB aparte (otro nombre, versión 1) con el mismo lock entre pestañas: no pide subir la versión de la base de ventas y una pestaña vieja nunca la abre. Si no, anotar el riesgo en "Lo que cambió al implementar".
4. **menor**: `features/cash-registers/data/upsert-store-cash-settings.data.ts:45`.
   - Pasar a "Sin cajas" cuenta solo los turnos `OPEN`, así que un `CONFLICT` sin cerrar no lo frena. Después, sus ventas van "sin caja" y el turno queda abierto.
   - **Qué propongo.** Usar `STILL_OPEN_CASH_SHIFT_WHERE`, como D2.
5. **menor**: `features/cash-registers/data/archive-cash-register.data.ts:24`.
   - Archivar **una caja** mira solo `OPEN`. Un `CONFLICT` sin cerrar queda colgado de una caja archivada, y su cierre escribe el retiro sobre esa caja.
   - **Qué propongo.** Mismo filtro.
6. **menor**: `features/cash-registers/data/claim-stale-cash-shifts.data.ts:11,25` y `list-stale-cash-shifts.data.ts:16`.
   - El aviso de turno abierto hace más de 24 h y la tarjeta del inicio no ven un `CONFLICT` sin cerrar. Con la opción (a) de Horacio, ese aviso es justo lo que lleva al supervisor a cerrarlo.
   - **Qué propongo.** Mismo filtro (ver la nota sobre la corrección pendiente, al final).
7. **menor**: `features/cash-registers/data/cash-movement.data.ts:75`.
   - La idempotencia del movimiento depende del lock entre pestañas. Sin `navigator.locks` (Safari < 15.4), dos pestañas pueden subir el mismo movimiento a la vez: las dos tienen el turno en `SHARE`, ninguna ve el duplicado y las dos insertan.
   - **Qué propongo.** Un `pg_advisory_xact_lock` sobre `shiftId + createdAt` antes de buscar el duplicado, o anotarlo como aceptado.
8. **menor**: `features/sales/hooks/use-offline-order-sync.ts:320`.
   - "Quitar" una operación en revisión la borra sin dejar nada en el servidor. Descartar una venta, en cambio, pasa por `discardOfflineSaleAction`, que lo anota en el historial de actividad. Quitar un movimiento o un cierre es plata que se movió y no queda registrada en ningún lado.
   - **Qué propongo.** Anotar el descarte en el historial, como las ventas, o explicarlo en el spec.
9. **menor**: `features/cash-registers/services/close-cash-shift.service.ts:207`.
   - `closedAt` es la hora del dispositivo, limitada solo a "no después de ahora". Un turno abierto en línea (hora del servidor) y cerrado sin conexión desde un dispositivo con el reloj atrasado puede quedar con `closedAt < openedAt`.
   - **Qué propongo.** Limitarlo también a `max(openedAt, closedAt)`.

## Nota para la próxima corrección (opción (a) de Horacio y menor 2)

No son faltantes de esta vuelta. Del diseño actual, esto es lo que hay que tener en cuenta:
- **El cierre en línea rechaza un `CONFLICT`.** `closeCashShiftService` hace `if (shift.status !== 'OPEN') throw SHIFT_NOT_OPEN` (`close-cash-shift.service.ts:57`). Para la opción (a) tiene que usar `withConflictClosedAtData` + `isCashShiftStillOpen`, conservar el estado `CONFLICT` y no tocar `lastClosedCash`. Es la lógica que ya tiene `closeOfflineCashShiftService`: conviene extraerla a una función común en vez de repetirla una tercera vez (con `autoCloseCashShiftService`, son tres caminos con el mismo `isConflict ? … : …`).
- **La pantalla de cajas no ve los `CONFLICT`.** `list-store-cash-registers.data.ts:44` trae un solo turno `OPEN` por caja. Un `CONFLICT` sin cerrar comparte caja con el turno normal, así que necesita su propia lista (una caja puede tener uno normal y uno o más `CONFLICT`). Lo mismo para el revelado del cierre ciego (`revealCashShiftClose`), que también exige `OPEN`.
- **Una carrera con la opción (a).** Si el supervisor cierra el `CONFLICT` y después llega el cierre encolado del dispositivo, `closeOfflineCashShiftService` responde `applied` sin escribir y el conteo del cajero se pierde en silencio. Está bien que no pise el cierre del supervisor, pero conviene que el dispositivo lo diga o que quede en el historial.
- **Menor 2 (ocultar en el POS el turno cuyo cierre sigue en la cola).** Hoy `setLocalShift(null)` lo oculta, pero la próxima carga lo trae de nuevo del servidor como `OPEN`, y `mergeWithDevice` no mira la cola. El arreglo natural es que `mergeWithDevice`, o el proveedor, descarte el turno del servidor si la cola tiene un `close` con ese `shiftId` o esa referencia. El hallazgo 1 va en la misma dirección.

## Preguntas para el usuario

Ninguna nueva (la del cierre de un `CONFLICT` ya la respondió Horacio).

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-19-code-review-1.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: línea `Estado` de la etapa 19, sigue `en revisión`.
- `agent-os/specs/2026-11-10-cajas/spec.md`: "Lo que cambió al implementar", etapa 19. Suma el segundo test que se rompe a propósito y la decisión (a) de Horacio.
- `agent-os/refactor-log.md`: fila de `feature/cash-offline-shifts` (`PosOfflineCashShiftOperations` y los avisos).
- No había notas en `docs/` ni en `agent-os/audits/` sobre esta etapa que actualizar.
