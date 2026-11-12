# Etapa 8a, tests 1

Resultado: LISTO (con observaciones ajenas a la etapa). Todo lo nuevo pasa; `tsc` sin errores y ESLint limpio sobre los tests tocados. No se corrigió código de la app.

Base: `127.0.0.1:54322/lanzate_test`, con `TEST_DATABASE_URL` inline; el corredor lo confirmó ("against 127.0.0.1/lanzate_test"). Ningún script suelto, ningún `*.integration.test.ts`.

## Tests escritos

### Unitarios (sin base)
- `__tests__/features/cash-registers/lock-order/movement-lock-order.test.ts` (actualizado, 13 casos). El caso "turno cerrado: rechaza con SHIFT_NOT_OPEN" pasó a: cajero del turno → `FORBIDDEN` sin escribir ni avisar; supervisor → tienda → turno SHARE → movimiento NO KEY UPDATE → update → ajuste `MOVEMENT_VOIDED` (egreso +monto, ingreso −monto, en efectivo, con motivo y `cashMovementId`), avisos `MOVEMENT_VOIDED` y `LATE_ADJUSTMENT` después; dueño sí; retiro del cierre → `MOVEMENT_NOT_VOIDABLE`; turno abierto: cajero ajeno `FORBIDDEN`, supervisor sin ajuste ni `LATE_ADJUSTMENT`; ningún `FOR UPDATE`.
- `__tests__/features/cash-registers/lock-order/sales-paths-lock-order.test.ts` (+29 casos, 47 en total; los 18 anteriores siguen):
  - Cambiar método: turno cerrado en orden exacto (orden FOR UPDATE → pago → turno SHARE → cancela → crea → ajustes → evento → aviso); dos ajustes −viejo +nuevo con un `groupId` y el `orderPaymentId` nuevo; el pago nuevo hereda turno y `paidAt`; ninguna escritura antes del turno; cajero en turno cerrado → `CASH_SHIFT_CLOSED_PAYMENT_LOCKED`; supervisor sin motivo o con motivo en blanco → `ADJUSTMENT_REASON_REQUIRED`; turno abierto (su cajero sí, otro no, supervisor sí, sin ajuste); pago "sin caja" sin consulta de turnos; mismo método no mira el turno; sin contexto de caja.
  - Anular pago: turno cerrado en orden exacto, un ajuste `PAYMENT_VOIDED`, escrituras después del turno, permisos y motivo, turno abierto, sin caja.
  - Reembolso local: desde el cajón en orden exacto (orden → pedido → modo → turno SHARE → saldo → reembolso → estado → evento); fuera del cajón (modo leído, ningún turno); sin `cashSource` → `REFUND_CASH_SOURCE_REQUIRED`; empleado sin turno rechazado en `OPTIONAL` y `REQUIRED`; dueño sin caja; "Sin cajas"; tienda fuera de la bandera; sin actor.
  - Cancelar con seña: orden → modo → turno SHARE → reservas → … → stock → cancelada → seña → evento; el turno antes de liberar reservas, devolver stock o marcar la orden; fuera de la caja; sin `cashSource` (nada liberado); empleado sin turno rechazado y dueño "sin caja"; seña que se queda; "Sin cajas"/fuera de la bandera/sin actor; sin seña por decidir.
  - Todos afirman que ninguna consulta usa `FOR UPDATE` sobre cajas, turnos, movimientos ni empleados.
- `__tests__/features/cash-registers/build-shift-adjustment-rows.test.ts` (12): cambio −viejo +nuevo y su suma cero, `customKey` y etiqueta de "Otro" solo del lado que corresponde, redondeo a centavos, anulación −monto, movimiento (egreso +, ingreso −, siempre efectivo).
- `__tests__/features/cash-registers/lock-shift-for-payment-change.test.ts` (16): R6 completa. Sin turno o fila inexistente → `null` sin consultar; abierto (cajero, supervisor y dueño sí; otro cajero y empleado sin permisos de caja `SHIFT_PAYMENT_LOCKED`; sin contexto solo el cajero; sin pedir motivo); cerrado (supervisor y dueño con motivo `closed: true`; cajero del turno `SHIFT_CLOSED_PAYMENT_LOCKED`, y el permiso se chequea antes que el motivo; `null`, vacío, en blanco → `ADJUSTMENT_REASON_REQUIRED`, también para el dueño); siempre `FOR SHARE`, una vez.
- `__tests__/features/cash-registers/resolve-refund-cash-source.test.ts` (11): todas las ramas de 4.10. Sin actor, fuera de la bandera, `DISABLED` y sin fila de ajustes → `null/null` sin leer turnos y se ignora el `cashSource` del cliente; `OPTIONAL` y `REQUIRED` sin `cashSource` → error (también el dueño); `OUTSIDE_DRAWER` sin leer turno; `CASH_DRAWER` con turno (el del que reembolsa, `FOR SHARE`), empleado sin turno `SHIFT_REQUIRED_FOR_CASH` en `OPTIONAL` y `REQUIRED`, dueño sin turno "sin caja".
- `__tests__/features/cash-registers/payment-change-actions.test.ts` (21, extra, no pedido): las cinco acciones con auth y servicios simulados. Sin permiso → rechazo antes del servicio (cambiar `can_update_orders`, anular y reembolsar `can_process_refunds`, cancelar con seña exige además `can_process_refunds`); el dueño siempre puede; el contexto de caja que recibe el servicio sale del acceso y nunca de lo que manda el cliente; `reason` recortado a 500; `cashSource` acotado a los dos valores conocidos; `getRefundCashCheckAction` con el permiso de cada diálogo, solo un booleano (nunca el esperado), sin turno / "Sin cajas" / monto inválido → `false`.

### De base
- `__tests__/features/cash-registers/payment-changes-and-refunds.dbtest.ts` (37, tienda de vista previa y otra fuera de la bandera, mismo dueño, limpieza por dueño y por tienda, errores con `try/catch`, sin `expect().rejects`):
  - Cambiar método, turno abierto: su cajero sí (pago viejo `CANCELLED`, nuevo con turno y `paidAt` heredados, sin ajuste); otro cajero → `CASH_SHIFT_PAYMENT_LOCKED` sin tocar nada, supervisor sí; sin contexto de caja.
  - Cambiar método, turno cerrado: supervisor con motivo → dos ajustes (−efectivo +tarjeta) con un `groupId`, actor, motivo, `orderPaymentId` del pago nuevo, y el cierre no se reescribe (esperado y hora de cierre iguales); dueño con motivo; cajero rechazado aun con motivo; supervisor sin motivo o en blanco rechazado; mismo método no escribe; venta con dos métodos ajusta solo el monto cambiado.
  - Anular seña: turno abierto (cajero sí, otro no, supervisor sí, sin ajuste); cerrado con motivo (un ajuste `PAYMENT_VOIDED` −seña ligado al pago); cerrado con cajero o sin motivo rechazado y el pago sigue `CAPTURED`.
  - Reembolso local: desde el cajón de una venta vieja sale del turno de hoy; baja el esperado del cierre y fuera del cajón no; fuera del cajón sin turno; sin `cashSource` rechazado en `OPTIONAL` y `REQUIRED` (también el dueño) y no se crea la fila; empleado sin turno rechazado en ambos modos y fuera del cajón sí; dueño sin turno "sin caja"; dos turnos abiertos, cada uno el suyo; monto mayor al cobrado sigue rechazado.
  - Seña al cancelar: desde la caja (turno del que cancela; el cierre queda en 0); desde otro turno que el del cobro; fuera de la caja; sin `cashSource` (la orden sigue abierta y la seña `CAPTURED`); empleado sin turno rechazado y orden abierta, dueño "sin caja"; seña que se queda (el cierre la cuenta).
  - Anular movimiento: turno cerrado, cajero `FORBIDDEN`; supervisor egreso +30 y ingreso −100 (efectivo, `cashMovementId`, motivo; cierre sin reescribir); dos anulaciones → `CASH_MOVEMENT_ALREADY_VOIDED` y un solo ajuste; retiro del cierre no se anula; turno abierto (cajero sí sin ajuste, otro no).
  - "Sin cajas" y fuera de la bandera: cambiar, anular, reembolsar y cancelar con seña como antes, `cashSource` y `cashShiftId` en `null`, sin ajustes (el `cashSource` que manda el cliente se ignora); reembolso sin `cashSource` no se exige; un pago "sin caja" en tienda con cajas lo cambia y anula cualquiera con permiso.
  - Carrera, cinco rondas, `Promise.allSettled` de los dos servicios reales: cambiar el método y cerrar el turno a la vez. Invariante: sin errores de Postgres; un solo pago `CAPTURED` (tarjeta, en el turno); si no hay ajustes el cierre ya contó la tarjeta (esperado 0), y si hay ajustes son dos y el cierre contó el efectivo (esperado 1000).

## Corridas

| Corrida | Resultado |
|---|---|
| Antes de filtrar: archivos que agarra `cash-registers` (comando de feature-pipeline §4) | 22 archivos, ninguno `.integration.` |
| `bun run test cash-registers` | 22/22 archivos, 263 tests pasan, 0 fallan |
| `bun test` uno por uno: `offline-queue-rules` (16), `pos-order-schema` (10), `pos-order-rules` (47), `payment-methods-label` (3), `get-last-orders-for-drawer.action` (3), `delete-store-service` (8), `features/employees/__tests__/*.test.ts` (6 archivos: 7, 6, 5, 7, 9, 3) | todos pasan. No se usó `bun run test sales` (el filtro agarra `*.integration.test.ts`); ninguno de estos importa `@/lib/prisma` real |
| `bun test features/notifications/__tests__/fire-notification.test.ts` | falla, ver hallazgo 2 (ajeno) |
| `bun run test:db payment-changes-and-refunds` | 37/37 |
| `bun run test:db cash-registers` | 7/7 archivos: admin 17, close-race 2, close 9, main-register 6, open 12, nuevo 37, sale-to-shift 28 |
| `bun run test:db later-payments` | 22/22 |
| `bun run test:db create-pos-order.data` | 9/9 |
| `bun run test:db payment-surcharges` | 14/14 |
| `bun run test:db mp-payment-change` | 8/8 |
| `bun run test:db order-payment-webhook-refund` | 6/6 |
| `bun run test:db order-cancel-refund.service` | 1 pasa, 2 fallan, ver hallazgo 1 (ajeno) |
| `bunx tsc --noEmit` (completo) | 0 errores |
| `bunx eslint` sobre los 7 archivos de test tocados | limpio |

## Hallazgos

1. **menor (ajeno a la etapa)** — `__tests__/features/sales/order-cancel-refund.service.dbtest.ts:178` y `:207`. Dos de sus tres casos fallan, y fallaban antes: crean una venta del POS sin pagos, que por defecto es en efectivo, y la sucursal del test no tiene `BranchPaymentMethod` (`errors.order.paymentMethodNotEnabled`, `create-order-transaction.service.ts:481`, sin cambios en esta etapa); y aun con eso, el primero choca con `CANNOT_CANCEL_COMPLETED_ORDER` (una venta pagada del POS queda `COMPLETED` y no se cancela, regla de `cancel-order.service.ts:66` que también está en `HEAD`). Es un test viejo, no un error del código. El spec lo lista como "siguen pasando", pero lo que cubre (cancelar y reembolsar con el turno) lo cubre ahora el dbtest nuevo. Propone: una rama chica `fix/stale-db-tests-sales` (agregar el método de pago a la sucursal y usar una reserva en vez de una venta pagada), como pide `agent-os/test-database.md` §5. Lo probé y lo revertí: el archivo quedó como estaba.
2. **menor (ajeno a la etapa)** — `features/notifications/__tests__/fire-notification.test.ts:17`. Está escrito con `vi.mock` (vitest) y `bun test` lo rechaza (`vi.mock is not a function`). El spec lo lista como "tiene que seguir pasando"; no corre bajo bun. Propone: pasarlo a `mock.module` de bun o sacarlo de la lista de 9.1.
3. **menor (observación)** — `features/cash-registers/services/lock-shift-for-payment-change.service.ts:27`. R6 se aplica según el `cashShiftId` del pago, no según el modo actual: si la tienda pasa a "Sin cajas" después, los pagos que ya estaban en un turno siguen protegidos por R6 (turno cerrado: solo supervisor con motivo). El spec dice "un pago 'sin caja' sigue como hoy", no habla de este caso, y el test del dbtest lo deja cubierto solo con pagos sin turno. Probablemente es lo correcto (el dato ya está en el cierre); se anota por si se quiere decidir. Propone: dejarlo así.
4. **menor (observación, preexistente)** — una orden reservada cancelada con la seña devuelta queda con `paymentStatus` `PARTIALLY_PAID` (la seña es menor que el total: `recalculateOrderPaymentStatus` calcula desde los pagos y los reembolsos solo cuentan si lo cobrado cubre el total). Sin cambios en esta etapa; el dbtest nuevo no afirma el estado de pago. Propone: ninguna acción para 8a; anotarlo si interesa para el balance.

Nada bloqueante. El código de la etapa se comporta como dicen el spec y la revisión de código en todos los casos probados, incluida la carrera.

## Preguntas para el usuario
Ninguna.

## Pasos de prueba manual

**Corrección del coordinador (2026-11-12):** la primera versión de esta sección pedía abrir y cerrar turnos y anular movimientos desde la pantalla "Cajas". Eso no se puede: las acciones de abrir turno, cerrar turno y movimientos existen en el servidor (etapas 3 a 5), pero ninguna pantalla las llama todavía (abrir turno llega con el POS en la etapa 9; cerrar y movimientos en la 10; los diálogos de reembolso y motivo en la 11). La pantalla "Cajas" de la etapa 6 solo administra cajas y ajustes. Por eso todo caso que depende de un turno abierto o cerrado se verifica **solo con tests**, y a mano se prueba lo que sí se ve hoy.

**No se prueba a mano (cubierto por tests):** cambiar o anular el pago de otra persona con el turno abierto o cerrado (R6), el motivo obligatorio con turno cerrado, los ajustes `PAYMENT_METHOD_CHANGED`, `PAYMENT_VOIDED` y `MOVEMENT_VOIDED`, el esperado de efectivo al cerrar y anular movimientos en turno abierto o cerrado. Los cubren `payment-changes-and-refunds.dbtest.ts` (37 casos, con turnos reales y la carrera con el cierre), `lock-shift-for-payment-change.test.ts`, `payment-change-actions.test.ts`, `movement-lock-order.test.ts` y `sales-paths-lock-order.test.ts`. Se podrá ver de punta a punta recién con las etapas 9, 10 y 11.

Usuarios: el dueño de `lo-de-mauri`, y un empleado "Cajero" con "Editar pedidos" y "Procesar reembolsos". Ruta del detalle de una orden: `/es/stores/<subdomain>/orders/<id>`.

Qué es una "tienda real" acá: cualquier tienda que **no** esté en `CASH_REGISTERS_PREVIEW_STORE_IDS` (hoy `lo-de-mauri` y la tienda con id `cmva86xjc001hbsj6uowcj0t2`), o sea con la bandera apagada.

**A. Tienda real, sin tocar nada de cajas (lo más importante)**
1. Con el dueño, en una orden con un pago en efectivo: cambiar el método a tarjeta. Queda el pago nuevo y el evento "Medio de pago cambiado" en la línea de tiempo, igual que antes.
2. En una reserva con seña, anular el pago de la seña: la orden vuelve a "Sin pagar".
3. Reembolsar parte de una venta pagada: se registra y el estado pasa a "Parcialmente reembolsada".
4. Cancelar una reserva con seña eligiendo devolverla: queda cancelada y la devolución registrada. Repetir eligiendo quedarse con la seña (con motivo).
5. Nada de lo anterior pide elegir de dónde sale el dinero ni muestra cartel de caja.
6. En Historial, el filtro por tipo de entidad se ve completo (con "Caja" y "Turno de caja"), sin claves crudas.

**B. `lo-de-mauri` en "Sin cajas"** (Ajustes de cajas → modo "Sin cajas")
1. Repetir los puntos 1 a 4 de A con el dueño y con el Cajero. Todo igual que antes, sin pedir "de dónde sale el dinero".

**C. `lo-de-mauri` en "Opcional", solo lo que no necesita turno**
1. Reembolsar una venta, o cancelar una reserva con seña eligiendo devolverla: "Elegí de dónde sale el dinero: de la caja o fuera de la caja." (esperado hasta la etapa 11).
2. Cancelar una reserva con seña quedándose con la seña (con motivo): funciona.
3. Un cobro en efectivo en el POS sin turno (no hay forma de abrir uno): queda "sin caja". Cambiar el método de ese pago, con el dueño o el Cajero, funciona y no pide turno ni motivo.

**D. Visual, impresión, mail, varios dispositivos y sin conexión**
- Visual: los mensajes de A a C se ven completos, sin claves crudas (`errors.cashRegisters...`) y en inglés al cambiar el idioma.
- Impresión del ticket: imprimir el de una venta con el pago cambiado de método; muestra el método nuevo.
- Mail: con un producto digital, cambiar el método de un pago que deja la orden pagada: el mail de descarga llega una sola vez.
- Varios dispositivos: dos navegadores sobre la misma venta; el dueño cambia el método mientras el Cajero tiene abierto el detalle; al recargar, el Cajero ve el método nuevo, sin errores.
- Sin conexión (modo avión): cambiar el método en el detalle falla con el aviso de conexión normal, sin dejar nada a medias; al volver la conexión la orden sigue con el método anterior.

## Archivos tocados
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\lock-order\movement-lock-order.test.ts` (actualizado)
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\lock-order\sales-paths-lock-order.test.ts` (ampliado)
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\build-shift-adjustment-rows.test.ts` (nuevo)
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\lock-shift-for-payment-change.test.ts` (nuevo)
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\resolve-refund-cash-source.test.ts` (nuevo)
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\payment-change-actions.test.ts` (nuevo)
- `E:\personal-dev\lanzate\__tests__\features\cash-registers\payment-changes-and-refunds.dbtest.ts` (nuevo)
- `E:\personal-dev\lanzate\agent-os\specs\2026-11-10-cajas\tasks.md` (estado de la etapa 8a: `lista para QA manual`)
- `E:\personal-dev\lanzate\agent-os\specs\2026-11-10-cajas\reviews\stage-8a-tests-1.md` (este informe)
