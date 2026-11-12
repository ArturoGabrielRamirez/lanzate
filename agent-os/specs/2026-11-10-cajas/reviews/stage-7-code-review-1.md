# Revisión de código — Etapa 7, vuelta 1

Fecha: 2026-11-12. Rama `feature/cash-sales-to-shift`, cambios sin commitear sobre `dev`.

## Resultado

**LISTO.** Sin bloqueantes ni importantes. La etapa pasa a `en tests`.

Verificado: `bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` sobre los archivos de la etapa, sin salida; pasan `offline-queue-rules.test.ts` (16), `pos-order-rules.test.ts` (47) y `pos-order-schema.test.ts` (10). **No se corrieron `dbtest`** (la base de pruebas está apagada) y todavía no hay tests nuevos de la etapa (los escribe `feature-tester`). Los `dbtest` de `tasks.md` ("siguen pasando" y `sale-to-shift.dbtest.ts`) quedan pendientes.

## Hallazgos

1. **Menor** — `tasks.md` (etapa 7, última tarea): la casilla incluía `features/sales/constants/messages.ts`, que no se tocó; las claves de error de turno están en `features/cash-registers/constants/messages.ts:87-94`. Ya anotado en `spec.md` ("Lo que cambió al implementar") y en la casilla. Sin acción.
2. **Menor** — `features/sales/services/add-order-payment.service.ts:88`: la transacción del cobro posterior no hace `SET LOCAL lock_timeout = '10s'` (spec 4.0 lo pide para los caminos de caja). Con el turno `SHARE` nuevo, un cobro puede esperar a un cierre en curso; lo acota el `timeout: 20000` de `STOCK_TRANSACTION_OPTIONS`, así que no hay espera indefinida. Propone: agregar el `SET LOCAL` al empezar la transacción (una línea, como `create-order-transaction.service.ts:203`) o dejarlo anotado para la etapa 8a, que toca el mismo servicio. No bloquea.
3. **Menor** — `features/cash-registers/types/cash-registers.types.ts:13-14`: dos líneas en blanco seguidas después del `import`. Cosmético.

## Lo pedido, punto por punto

**(1) El resolver contra la tabla de 4.0** (`resolve-payment-cash-shift.service.ts`). Las 14 filas coinciden:
- `DISABLED` (incluida la bandera apagada, que ya llega aplicada por `getStoreCashSettingsData`) devuelve `null` sin leer nada más.
- En línea con turno abierto: POS compara sucursal (`OTHER_BRANCH`) y, si `expectedShiftId !== undefined`, el id (`CHANGED`). `COUNTER` y `REFUND` toman el turno sin comparar, como dice la tabla.
- Sin turno y POS: `REQUIRED` y no dueño da `SHIFT_REQUIRED`; si no, un id esperado con valor da `CHANGED`; si no, "sin caja". `null` esperado no rechaza.
- Sin turno y `COUNTER`: solo rechaza con efectivo, `REQUIRED` y no dueño. Sin efectivo, `OPTIONAL` y dueño dan "sin caja".
- Sin turno y `REFUND`: no dueño con efectivo rechaza en `OPTIONAL` y `REQUIRED`; dueño da "sin caja".
- Sin conexión: nunca lanza. Un turno del actor en esa tienda, abierto o cerrado y de cualquier sucursal, queda vinculado, con `shiftStatus` para el ajuste. Un turno `CONFLICT`, ajeno, de otra tienda o inexistente da `CASH_SHIFT_UNKNOWN`. Sin id, `REQUIRED` y no dueño da `CASH_SHIFT_MISSING`.
- Sin conexión no filtra por `branchId`: acorde a la tabla y a la sección 8.

**(2) Orden de bloqueos y ningún insert antes de un bloqueo.**
- Venta (`create-order-transaction.service.ts`): tienda `KEY SHARE` (:207) → sucursales (:224) → lecturas → resolver, que toma el turno `FOR SHARE` (:523) → número de venta (:549) → orden → pagos → ajuste tardío. Antes del turno solo hay lecturas (líneas, precios, ajustes de caja); nada se escribe. Coincide con la fila "Venta del POS" de 4.0. El empleado y la caja no se bloquean en este camino, como dice la tabla.
- Cobro posterior (`add-order-payment.service.ts`): orden `FOR UPDATE` (:91) → lectura → resolver (turno `SHARE`) → `refreshOrderSurchargeData` → pagos. El primer escribiente va después del turno. Coincide con la fila "Registrar pago". El cobro no toma la tienda `KEY SHARE`; la tabla de 4.0 tampoco la pone en esa fila.
- El ajuste `LATE_OFFLINE_SALE` y los pagos apuntan al turno que ya está en `SHARE`: el `KEY SHARE` de la clave foránea no espera a nadie (nadie toma `FOR UPDATE` sobre `cash_shifts`).
- La clase del turno es una hoja: `createCashShiftAdjustmentsData` no toma ningún bloqueo propio.

**(3) Bandera apagada o "Sin cajas": nada cambia salvo `paidAt` sin conexión.**
- Apagada: `isCashRegistersAvailable(storeId)` falso, no se lee nada de cajas, `cashShiftId` es `null`, no hay ajuste ni aviso.
- Encendida y `DISABLED`: una lectura de `StoreCashSettings`, el resolver devuelve `null` en la primera línea, `cashShiftId` es `null` (`addOrderPaymentData` no lo escribe cuando es `null`).
- `paidAt` solo se pasa en una reposición sin conexión (`moment.offline ? moment.placedAt : undefined`); `placedAt` nunca es `undefined` (`resolve-offline-moment.ts:19`), y en una venta en línea `paidAt` queda `undefined`, así que sigue `new Date()`.
- La venta de la tienda pública (`createStorefrontOrderService`) no pasa `cashActor`: el resolver no corre.
- `addOrderPaymentData` tiene solo estos tres llamadores en la venta y uno en el cobro; todos actualizados. `change-order-payment-method` y `void-order-payment` quedan para 8a.

**(4) Claves de error de turno: recomendación, mantener `errors.cashRegisters.*`.** Verificado en `classify-sync-error.ts:26-28`: `errors.store.`, `errors.branch.` y `errors.order.` mandan a "revisión"; todo lo demás, a "reintentar". Pero la cola sin conexión nunca recibe esos cuatro errores: cualquier reposición lleva `offlineQueuedAt` (`use-offline-order-sync.ts:82`), eso hace `moment.offline = true` (incluso con fecha inválida, adelantada o vieja) y con eso el resolver no lanza. Solo los ven las ventas en línea, que muestran el mensaje en un `toast`. El plan no fijaba un prefijo (el spec solo nombra códigos `CASH_SHIFT_*`). Con `errors.order.*` el dato no cambiaría el comportamiento hoy y mezclaría claves de cajas en la feature de ventas; con `errors.cashRegisters.*` queda junto a sus hermanas. Si algún día una venta en cola recibiera un error de turno, "reintentar" es el destino más seguro que "revisión" (un cambio de turno se arregla solo con la próxima apertura). Registrado en `spec.md`.

**(5) `cashShiftId` ausente (`undefined`) no se compara: confirmado, no abre un hueco.** El servidor sigue decidiendo el turno: busca el abierto del propio actor, compara siempre la sucursal, y `REQUIRED` rechaza con o sin el campo. Un cliente que lo omite solo pierde el aviso de pantalla vieja; no puede escribir en un turno ajeno ni en uno cerrado (el id jamás se usa para elegir el turno en línea). Sin conexión el id sí se usa, pero se valida: del actor, de la tienda y no `CONFLICT`. Hasta la etapa 9 nadie lo manda, y la bandera está apagada. La etapa 9 tiene que mandar siempre `string | null`.

## Otros caminos y casos borde seguidos

- Monto 0 / sin pagos: el ajuste tardío no se escribe si `payments.length === 0` o `checkoutMode === 'UNPAID'`; `createCashShiftAdjustmentsData` sale sin filas.
- Turno cerrado en línea: no puede darse un `CLOSED` en línea (el `SELECT` pide `status = 'OPEN'`); con turno cerrado entre la pantalla y el envío, el actor queda sin turno y recibe `CHANGED` / "sin caja" según la tabla.
- Dueño: con turno abierto en otra sucursal, `OTHER_BRANCH` igual (la tabla no lo exceptúa). Sin turno, "sin caja".
- Dos ventas a la vez del mismo turno: `SHARE` con `SHARE`, no se esperan. Un cierre en curso hace esperar a la venta, que después no ve el turno abierto.
- Reintento de la misma venta: `withOrderReplayGuard` devuelve la guardada antes de correr la transacción; no se vuelve a escribir ajuste ni aviso. El aviso `LATE_ADJUSTMENT` va después del commit y solo en la corrida que creó la orden.
- Multi-pago con el mismo método: `sumPaymentsByMethod` suma por método y `customKey` con redondeo a dos decimales; `methodLabel` solo para `OTHER`.
- Avisos nuevos: `describeOfflineWarnings` los cubre y las dos claves existen en `es.json` y `en.json` junto a las hermanas. El aviso al dueño por reposición con diferencias (`ORDER_OFFLINE_WARNINGS`) cuenta los nuevos sin cambios.
- Importación circular de solo tipos entre `cash-registers.types.ts` y los tipos de ventas: inofensiva (`import type`).
- Convenciones: Prisma solo en `*.data.ts`; imports con `@/`; textos en `messages/*.json`; no se tocó la tienda pública.
- Redundancia aceptable: `isCashRegistersAvailable` antes de `getStoreCashSettingsData` (que ya aplica la bandera) solo evita una consulta en las tiendas reales.

## Documentación al día

- `tasks.md`: casillas verificadas, estado `en tests`, nota sobre `features/sales/constants/messages.ts`.
- `spec.md`: cinco líneas en "Lo que cambió al implementar" (claves de error, `cashShiftId` ausente, orden de lectura de la bandera, `CashLateAdjustmentEvent`, `sumPaymentsByMethod`).
- `refactor-log.md`: no corresponde, no hay UI.
- `audits/` y `docs/`: nada que esta etapa cierre; la nota sobre bloqueo de días cerrados (`pos-point-13-later-payments.md`) la reemplaza la etapa 8a.

## Preguntas para el usuario

Ninguna.

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/reviews/stage-7-code-review-1.md` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/spec.md`
