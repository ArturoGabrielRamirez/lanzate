# Etapa 19 (Turnos sin conexión): revisión de código, vuelta 2

Fecha: 2026-11-15. Rama `feature/cash-offline-shifts`, sin commits: la etapa es el diff del working tree (`supabase/.temp/` es ajeno). Revisa la corrección de `reviews/stage-19-code-review-1.md` y las dos fallas que el implementador corrigió de paso (`cash-shift-detail.tsx`, `void-cash-movement.service.ts`).

## Resultado

**CON OBSERVACIONES.** Lo que se pidió en la vuelta 1 está hecho y bien hecho. Quedan tres casos importantes que aparecen ahora que un `CONFLICT` se cierra como un turno más (opción (a)):
- el dispositivo sigue usando un `CONFLICT` que un supervisor ya cerró;
- un `CONFLICT` cerrado no aparece ni en el historial ni en el balance;
- una apertura sin conexión puede subir antes que el cierre anterior del mismo cajero y quedar como un choque falso.

## Lo verificado sin hallazgos

- **Opción (a), servidor.**
  - `closeCashShiftService` usa `lockCashShiftToCloseData` + `isCashShiftStillOpen` + `getCashShiftCloseOutcome`.
  - Un `CONFLICT` sin cerrar se cierra, sigue `CONFLICT` y no toca `lastClosedCash`.
  - Los tres caminos de cierre (en línea, cola, sin conteo) comparten la regla. No queda ningún `isConflict ? … : …` repetido.
  - `getCashShiftForCloseAction` lee el `CONFLICT` con `STILL_OPEN_CASH_SHIFT_WHERE`. Exige supervisión y la bandera, igual que antes.
- **Las consultas de un cierre `OPEN` no cambian.**
  - `withConflictClosedAtData` devuelve la fila tal cual si no es `CONFLICT`. El cierre en línea y el automático de un turno `OPEN` hacen exactamente las mismas consultas que en `dev`.
  - Solo el cierre desde la cola suma `getCashShiftCloseInfoData`, y es un camino nuevo.
  - Los tests de orden de bloqueos (9.1) pasan todos.
- **Pantalla de cajas.**
  - `ConflictShiftsCard` y `listUnclosedConflictCashShiftsData` se leen solo con `actor.isSupervisor`, filtradas por tienda.
  - Un `CONFLICT` de más de 24 h no sale dos veces.
  - Usa `IndustrialCard`, `ViewDetailsButton` y `Button`, con textos en es/en.
- **Ocultar el turno con el cierre en la cola (menor 2).**
  - `listQueuedCashShiftCloseKeys` filtra por usuario y tienda.
  - `mergeWithDevice` descarta el turno `id:` o `ref:` que tiene un cierre en la cola.
  - Si el cierre se quita o no aplica, el POS recarga.
- **Hallazgo 1 (cierre con cosas del turno en la cola).**
  - `hasQueuedItemsOfCashShift` encola el cierre también con conexión.
  - **No queda colgado.** Una venta o un movimiento en revisión no frena el cierre (`isWaitingOnCashShift` los saltea). Uno en espera de reintento lo frena como mucho hasta su próximo intento (`computeNextRetryAt`, tope 60 s), o hasta que pase a revisión.
  - Las ventas de otro usuario en el mismo dispositivo no entran en `outstanding`, así que tampoco frenan.
- **Movimiento tardío (`createdAt < closedAt`).**
  - Lee bajo el `SHARE` del turno, el mismo orden de bloqueos que el movimiento en línea.
  - El ajuste va en efectivo (+ ingreso, − egreso) en la misma transacción, y sale `LATE_ADJUSTMENT`.
  - **Subirlo dos veces no duplica.** El duplicado se busca antes del insert y el ajuste se escribe en la misma transacción, así que el reintento encuentra la fila y responde sin escribir ni avisar.
  - **Anularlo después** escribe `MOVEMENT_VOIDED` con el signo contrario (neto 0).
- **Reusar `LATE_OFFLINE_SALE` sin `orderId`** no rompe ninguna lectura:
  - `computeExplainedDifference`, el historial y el balance (diferencias y flujo) suman las filas `CASH` sin mirar el tipo ni el pedido;
  - el detalle ya trata un `orderId` nulo (`orderSaleNumber: null`) y le pone el nombre "movimiento";
  - el ticket no lista ajustes;
  - el texto del aviso usa `adjustmentKind` como texto libre.
  - Una venta tardía siempre escribe `orderId` (`create-order-transaction.service.ts:701`).
- **Hallazgo 2.** Con el navegador en línea y sin respuesta, el movimiento no se encola: muestra `movementNoAnswer` y recarga. Si el navegador está sin conexión en el `catch`, el movimiento se encola. Ahí queda una ventana chica (la respuesta se pierde justo cuando se corta la conexión), y es aceptable.
- **Menores 4, 5, 6 y 9.**
  - `countOpenCashShiftsForStoreData`, `cashRegisterHasOpenShiftData`, `listUnalertedStaleCashShiftsData`, `claimStaleCashShiftAlertData` y `listStaleCashShiftsData` usan `STILL_OPEN_CASH_SHIFT_WHERE`. Ninguno tenía otro `OR` que lo pise.
  - El `closedAt` del cierre desde la cola queda en `[openedAt, ahora]`.
- **Menores 3, 7 y 8:** en `HALLAZGOS.md`, con fuente y estado.
- **Fallas corregidas de paso.**
  - El detalle usa `isCashShiftClosed`.
  - `voidCashMovementService` lee `closedAt` con `withConflictClosedAtData` después del mismo `SHARE`, sin cambiar el orden: tienda → turno `SHARE` → movimiento.
- **Verificación.**
  - `bunx tsc --noEmit`: 0 errores.
  - `bunx eslint` sobre los 67 `.ts`/`.tsx` del diff: 0 errores y 1 aviso ya existente (`setIsMpQrPaid`, `pos-checkout-form-content.tsx:463`).
  - `bun run test cash-registers` (57 archivos, ninguno `.integration.`): 55 pasan. Fallan los dos casos rotos a propósito y anotados ("a shift in CONFLICT" de `resolve-payment-cash-shift.test.ts` y `pos-cash-shift-components.test.tsx`, "counting the same as left").
  - Archivo por archivo, con `bun run test <nombre>`: `offline-order-sync-sale-event`, `offline-queue-rules`, `pos-order-rules`, `pos-order-schema`, `pos-cash-shift-branch-and-scan` y `pos-screen-pricing` pasan. No corrí `offline-replay.integration.test.ts`.

## Hallazgos

1. **importante**: `features/cash-registers/hooks/use-my-cash-shift.ts:45-47` (y `components/admin/conflict-shifts-card.tsx`).
   - **El caso.** El cajero tiene en el POS un turno local `offlineConflict` y sigue vendiendo con conexión. Un supervisor lo cierra desde Cajas (opción (a)). El dispositivo no se entera: `mergeWithDevice` hace ganar siempre al turno local, y `getMyCashShiftAction` no devuelve un `CONFLICT`.
   - **Qué pasa después.**
     - Las ventas siguientes llegan como tardías (ajuste `LATE_OFFLINE_SALE`). La plata queda explicada, pero el cajero cree que su turno sigue abierto.
     - Los movimientos hechos después del `closedAt` van a revisión (`CASH_SHIFT_NOT_OPEN`), y lo único que se puede hacer es "Quitar": la plata salió del cajón y el movimiento no queda en ningún lado.
     - El cierre del cajero llega al final como `closedElsewhere`.
   - La tarjeta tampoco le avisa al supervisor que el dispositivo puede seguir usándolo.
   - **Qué propongo.**
     - Con conexión, que la carga del turno confirme el estado del turno local: por ejemplo, que `getMyCashShiftAction` reciba el `clientReferenceId` local y conteste si ese turno ya está cerrado.
     - Si está cerrado, `mergeWithDevice` lo descarta con un aviso ("tu turno en conflicto lo cerró un supervisor; abrí una caja") y el POS pide abrir.
     - Sumar a la descripción de la tarjeta que, si el dispositivo sigue usando ese turno, lo que cargue después queda como tardío o en revisión.
2. **importante**: `features/cash-registers/data/list-cash-shifts.data.ts:19` y `data/balance/get-balance-shift-differences.data.ts:22`.
   - **El caso.** El historial de turnos y las diferencias del balance filtran `status: 'CLOSED'`. Un `CONFLICT` cerrado (por el supervisor con la opción (a), por la cola o por el cierre automático) desaparece de la tarjeta de conflictos y no aparece en ningún otro lado. Solo se llega con la URL del detalle.
   - **Qué se pierde de vista:** su conteo, su diferencia, sus ajustes tardíos (ventas, movimientos, MP) y sus correcciones. Tampoco suman a "Diferencia al cierre" del balance.
   - Además, el aviso `CLOSE_DIFFERENCE` de ese cierre manda a revisar "en Cajas", donde no está.
   - **Qué propongo.**
     - En las dos lecturas, `status: { in: ['CLOSED', 'CONFLICT'] }` con `closedAt: { not: null }`. El historial ya filtra y ordena por `closedAt`.
     - Opcional: un `Badge` "Choque" en la fila del historial.
     - Mantener el mismo filtro en las dos lecturas, para que los números del historial y del balance coincidan (lo pide el comentario de `getBalanceShiftDifferencesData`).
3. **importante**: `features/sales/utils/plan-offline-sync.ts:95` (`if (isOpen) return false`).
   - **El caso.** El cajero cierra sin conexión (o con conexión, detrás de lo pendiente: hallazgo 1 de la vuelta 1) y abre otra caja sin conexión. En la ronda, el cierre del turno viejo puede no subir:
     - espera una venta en reintento;
     - o falla con `busy` o sin respuesta y se reintenta.
   - Aun así la apertura nueva sigue, porque una apertura nunca espera. `openOfflineCashShiftService` encuentra el turno viejo todavía `OPEN` de la misma persona (`getOpenCashShiftIdOfUserData`), y la apertura queda **`CONFLICT` sin que haya habido choque**, con aviso al dueño y los supervisores.
   - **Con conexión.** Mientras el cierre sigue en la cola, el turno está oculto y la apertura en línea recibe `SHIFT_ALREADY_OPEN`. El diálogo recarga, pero el turno sigue oculto, así que el cajero ve "ya tenés un turno abierto" sin ningún turno. En "Obligatorio" no puede vender hasta que suba el cierre (segundos, o hasta 60 s si hay una venta en espera).
   - **Qué propongo.**
     - En `isWaitingOnCashShift`, que una apertura espere cualquier cierre del mismo cajero y tienda que siga en el dispositivo, no esté en revisión y sea anterior a ella. `outstanding` ya está filtrado por cajero y tienda.
     - En el diálogo de apertura, si hay un cierre de este usuario en la cola (`listQueuedCashShiftCloseKeys` no vacío), avisar "Tu cierre anterior todavía se está subiendo" en vez de mostrar `SHIFT_ALREADY_OPEN`. Otra opción es encolar la apertura, que con lo anterior espera al cierre.
4. **menor**: `features/cash-registers/context/pos-cash-shift-context.tsx:55` (`closedElsewhere`).
   - **¿Alcanza?** Para no pisar el cierre del supervisor, sí. Para que el conteo del cajero no se pierda, no del todo.
     - El aviso es un `toast` en memoria, en la pestaña que corrió la ronda. Si se recarga o se cierra, el conteo y el retiro del cajero no quedan en ningún lado.
     - Lo mitiga que el conteo del supervisor ya refleja el cajón: si el cajero retiró plata, sale una diferencia y llega `CLOSE_DIFFERENCE`.
   - **Qué propongo** (sin servidor ni zonas compartidas): en vez de borrar el cierre de la cola, dejarlo en `requires_review` con un error propio ("Otra persona ya cerró este turno: tu conteo fue X, retiro Y"). Así queda en el panel de la cola, sobrevive a la recarga y lo saca el cajero con "Quitar" cuando ya avisó. Para que no frene nada, `isWaitingOnCashShift` ya saltea lo que está en revisión. Hay que cuidar que `listQueuedCashShiftCloseKeys` no siga ocultando el turno (el turno ya está cerrado, así que no hay nada que ocultar).
5. **menor**: `features/cash-registers/services/create-cash-movement.service.ts:120-137`.
   - **Duplicado.** Un movimiento que ya se registró (se perdió la respuesta) y cuyo turno se cerró después con `closedAt <= createdAt` es rechazado (`SHIFT_NOT_OPEN`) **antes** de buscar el duplicado. Va a revisión aunque ya esté grabado. Puede pasar con el reloj del dispositivo adelantado respecto del servidor, o con un cierre sin conexión que se recortó a "ahora". No pierde plata, pero confunde.
     - Propuesta: buscar el duplicado antes de decidir si es tardío.
   - **Diferencia de relojes.** `createdAt` es la hora del dispositivo y el `closedAt` de un cierre en línea es la del servidor. Con el reloj del dispositivo adelantado, un movimiento hecho antes del cierre de un supervisor puede quedar "después" y terminar en revisión. Anotarlo como riesgo en 4.16, o comparar con una tolerancia.
   - **Etiqueta.** El movimiento tardío sale con `recordedAfterReveal: true` si el turno se había revelado, y en el detalle aparece con la etiqueta "registrado al cierre", aunque su ajuste ya lo explica. Propuesta: `false` cuando `late`.
6. **menor**: `features/cash-registers/components/admin/cash-shift-detail.tsx:269` y `messages/*.json` (`LATE_ADJUSTMENT`).
   - **El nombre.** Distinguir "movimiento tardío" por `!adjustment.orderId` funciona hoy, pero depende de una regla que no está escrita. El dato que lo dice es `cashMovementId`, y `get-cash-shift-detail.data.ts:72` no lo trae.
     - Propuesta: seleccionar `cashMovementId` y usarlo.
   - **El aviso.** El texto pasó a "Llegó una venta sin conexión o un movimiento de caja" **para todas las ventas tardías**, que ahora dicen menos que antes. El `payload.adjustmentKind` del aviso es texto libre (`format-cash-register-alert-message.ts:25`, con `other` de respaldo).
     - Propuesta: mandar `'LATE_OFFLINE_MOVEMENT'` en el payload desde `createOfflineCashMovementService` y sumar esa rama al `select`, dejando el texto de las ventas como estaba. No pide migración.
7. **menor**: `features/cash-registers/services/correct-cash-shift-count.service.ts:43` ("Corregir conteo" de un `CONFLICT` cerrado).
   - **¿Es aceptable?** Por ahora sí: es poco frecuente y la diferencia explicada se ve igual en el detalle. Pero con el hallazgo 2 resuelto, un `CONFLICT` cerrado entra al historial y al balance como cualquier turno, y no poder corregir su conteo queda raro.
   - **Qué propongo.** Que el servicio lea `closedAt` con `withConflictClosedAtData` y decida con `isCashShiftClosed`, igual que la anulación. El botón del detalle pasa a `isClosed`.

## Preguntas para el usuario

1. **Hallazgo 4. ¿Qué hacer con el conteo del cajero cuando un supervisor ya cerró su turno en conflicto?**
   - (a) Solo un aviso en el POS (como está).
   - (b) Que quede en el panel de la cola, en revisión, hasta que el cajero lo quite.
   - (c) Que quede en el historial de actividad o como aviso al supervisor. Pide tocar una zona compartida con Arturo.
   - **Recomiendo (b):** no toca el servidor y no se pierde con una recarga.

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-19-code-review-2.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: línea `Estado` de la etapa 19 (sigue `en revisión`).
- El spec, `refactor-log.md` y `HALLAZGOS.md` ya estaban al día con la corrección (verificado). No hay notas en `docs/` ni en `agent-os/audits/` que dependan de esta etapa.
