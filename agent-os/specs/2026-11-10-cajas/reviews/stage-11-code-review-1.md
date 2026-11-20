# Etapa 11, revisión de código 1 (2026-11-13)

Rama `feature/cash-order-detail-refunds`, cambios sin commitear. Revisé el diff de los 15 archivos modificados y los 7 nuevos de ventas (sin contar `supabase/.temp/`, que no es de la etapa) y lo que importan del servidor: `resolve-refund-cash-source.service.ts`, `lock-shift-for-payment-change.service.ts`, `get-store-cash-settings.data.ts`, `get-cash-actor-context.service.ts`, `get-refund-cash-check.action.ts`, `cancel-order.action.ts`, `create-order-refund.action.ts` y `void-order-payment.action.ts`.

## Resultado: LISTO

No hay hallazgos bloqueantes ni importantes. Quedan tres menores, que se pueden dejar para después.

## Verificación

- `bunx tsc --noEmit`: 0 errores (en todo el repo, incluido `__tests__/`).
- `bunx eslint` sobre los 20 archivos de la etapa: limpio.
- `messages/es.json` y `messages/en.json`: las mismas claves nuevas en los dos (`orders.detail.cash.*`, 7; `orders.refund.cashSource.*`, 6) y ninguna clave repetida (lo revisé con un script). Los errores del servidor que pueden volver (`refundCashSourceRequired`, `shiftRequiredForCash`, `shiftPaymentLocked`, `shiftClosedPaymentLocked`, `adjustmentReasonRequired`, `reasonTooLong`) ya tienen texto en `errors.cashRegisters.*`.
- `features/sales/__tests__/refund-cancelled-order.test.ts` importa `vitest` (línea 17). Su último cambio es `29f06e494`, la etapa no lo toca y no está en `git status`. **Falla desde antes y no es por esta etapa.**

## Tiendas reales, bandera apagada y "Sin cajas" (ventana de cuidado)

Seguí el camino de una tienda fuera de la bandera:
- `getOrderDetailCashContextData`: `isCashRegistersAvailable` es falso, así que no lee los ajustes. El modo es `DISABLED`, no busca el turno abierto y, como ningún pago de una tienda real tiene `cashShiftId`, tampoco lee turnos ni cajeros. **Cero consultas de cajas.** `getOrderDetailData` está en `cache` y lo comparten los dos fetchers. `requireStoreAccessForAction` también está en caché.
- Reembolso a mano y cancelación con seña: `showsCashRegisters` es falso, así que no se ve el selector y no se manda `cashSource`. El reembolso por Mercado Pago (`MpRefundEntry`) no recibe el contexto en ningún modo.
- Registrar pago: `cashBlocked` es falso y la lista y el método por defecto (`CASH`) quedan como antes.
- Cambiar método y anular: `paymentShifts` está vacío, así que `getPaymentShiftAccess` devuelve `{ allowed: true, closedShift: null }`. Se ve el `ConfirmDialog` de siempre y no se manda `reason`.
- Línea de caja de cada pago: es `null`.
- Si la acción del contexto falla, los dos fetchers usan `ORDER_DETAIL_NO_CASH_CONTEXT`, que es "Sin cajas".

En una tienda de prueba que pasó a "Sin cajas" con pagos de turnos, R6 sigue aplicándose en el cliente. Es correcto: `lockShiftForPaymentChange` no mira el modo, y sin esto se mostrarían botones que el servidor rechaza.

## El cliente refleja las reglas del servidor

| Regla | Cliente | Servidor | ¿Coinciden? |
|---|---|---|---|
| R6, turno abierto | `isViewerShift \|\| isSupervisor` | `isCashier \|\| actor.isSupervisor` | Sí |
| R6, turno cerrado o `CONFLICT` | `isSupervisor`, motivo obligatorio | `status !== 'OPEN'` → supervisor + `reason` | Sí |
| P3 (b), registrar pago | `REQUIRED && !isOwner && !openShift` | `COUNTER`, efectivo, `REQUIRED`, no dueño → rechazo | Sí |
| Reembolso desde la caja sin turno | deshabilitado si `!openShift && !isOwner` | `REFUND` sin turno, no dueño → rechazo en los dos modos; dueño → sin caja | Sí. El supervisor que no es dueño también queda deshabilitado, como en el servidor |
| `resolveRefundCashSource` | se manda `cashSource` solo con modo ≠ `DISABLED` | `DISABLED` → lo ignora; si no, lo exige | Sí |
| R4 | `useRefundCashCheck` solo con "Efectivo de la caja" y turno abierto; `source` `CANCEL` en la seña | permiso `can_update_orders` / `can_process_refunds` según `source` | Sí |

Cada error del servidor llega como `toast` traducido, por `Form` (`translateMessageKey`) o por el `toast.error` de `AddPaymentDialog`. Si la acción del contexto falla en una tienda con cajas, el reembolso sale sin `cashSource` y vuelve `refundCashSourceRequired`. Así quedó anotado en el spec y es aceptable.

## Las diferencias que anotó el implementador

Las cinco son aceptables:
1. **R6 también en "Sin cajas" si el pago tiene turno, con la línea de caja oculta en `DISABLED`.** Concuerda con §4.9 y con el servicio, que no mira el modo. §6.2 solo pide ocultar la línea.
2. **Acción propia `getOrderDetailCashContextAction`, con la lectura en `get-order-detail.data.ts`.** §6.2 dice que el contexto viene "en lo que ya trae `get-order-detail.data.ts`", y está ahí. Separarlo de `getOrderDetailAction` evita sumarle trabajo a los doce fetchers que no lo usan. Chequea el acceso a la tienda, igual que `getOrderDetailAction`. Filtra la orden y los turnos por `storeId`, así que no se filtran datos de otra tienda.
3. **"Efectivo" sale de la lista de Registrar pago en vez de deshabilitarse.** Se debe a una limitación de `SelectField`, la misma de la etapa 9, y el campo lo explica. Ver el hallazgo 1.
4. **Props nuevas opcionales, con "Sin cajas" por defecto.** Así ningún otro lugar que use estos componentes cambia. Además, hoy cada uno se usa en un solo lugar: lo confirmé con `grep`.
5. **Archivos extra de ventas** (`order-detail-actions-fetcher/-card`, `order-management.schema/.types`). Hacían falta, porque el reembolso y la cancelación se montan en la tarjeta de acciones y los dos esquemas nuevos van en `schemas/`. Ninguno es de una zona ajena.

Los caminos 7 a 10 de §5.1 tienen un solo cliente cada uno, el detalle de la orden: con `grep` de `cancelOrderAction`, `createOrderRefundAction`, `voidOrderPaymentAction`, `changeOrderPaymentMethodAction` y `addOrderPaymentAction` no aparece ningún otro componente. Todos quedaron actualizados.

## Otros puntos revisados

- **NumberField.** La etapa no agrega ningún `NumberField` ni usa `setError`. `InputField isRequired` solo dibuja el asterisco, sin `required` nativo. El `maxLength` del textarea no frena el envío. El `Form` global valida en `onChange`. No se repite el problema de la etapa 10.
- **Estado del selector.** `ManualRefundForm` vive dentro de `DialogContent`, que se desmonta al cerrar, así que el medio vuelve al valor por defecto cada vez que se abre. `CancelOrderDialog` hace lo mismo con el patrón `wasOpen`, porque el estado está fuera del contenido.
- **R4.** El hook descarta la respuesta vieja cuando cambia el monto (`cancelled` en el cleanup) y devuelve `false` si falla o si no aplica.
- **Componentes globales.** Usa `ToggleGroup` (con `className="w-full [&>button]:flex-1"`, como dice el catálogo), `Dialog` `drawer-mobile`, `Form`, `InputField`, `SelectField` y `ConfirmDialog`. Los avisos ámbar siguen el mismo patrón que otros 5 avisos de ventas y cajas, porque no hay un componente global de aviso.
- **Convenciones.** Prisma está solo en `get-order-detail.data.ts`, los imports usan `@/`, la acción usa `actionWrapper`, los tipos están en `types/` y las constantes en `constants/`.

## Hallazgos

1. **menor**, `features/sales/components/order-detail/add-payment-dialog.tsx:101-102,168`. Con `cashBlocked`, el texto "Efectivo no disponible: abrí una caja…" se muestra aunque la sucursal no tenga el efectivo habilitado, y en ese caso no había nada que sacar. Si después del filtro no queda ningún método, el `SelectField` queda vacío y el envío falla por `errors.required`, sin otra explicación. **Propuesta:** mostrar la descripción solo si `availableMethods` tenía `CASH` (`availableMethods.length !== paymentMethods.length`). Lo del select vacío es un caso raro (sucursal con solo efectivo, en "Obligatorio", empleado sin turno): alcanza con que la descripción lo explique.
2. **menor**, `features/sales/components/order-detail/order-refund-dialog.tsx:315-325`. `ManualRefundCashSource` tiene sus props escritas en la línea y no en `types/`. El archivo ya lo hace con `ManualRefundForm` y `MpRefundEntry`, así que es coherente con lo que hay, pero AGENTS.md pide interfaces de props. **Propuesta:** pasarlo a una interfaz en `order-detail.types.ts` si se vuelve a tocar el archivo. No hace falta otra vuelta por esto.
3. **menor**, `features/sales/components/order-detail/payment-card-row.tsx:71-80`. Con cajas prendidas, la línea "Sin caja" aparece también en pagos `PENDING` (un link de MP sin pagar) y `CANCELLED` (el pago viejo después de cambiar el método). §6.2 dice "cada pago", así que cumple. Pero en un link pendiente, "Sin caja" puede leerse como un problema. **Propuesta:** dejarlo así y que Horacio lo mire en la prueba manual. Si molesta, mostrar la línea solo en pagos `CAPTURED`.

## Preguntas para el usuario

Ninguna.

## Documentación actualizada

- `tasks.md`: casillas verificadas y `Estado: en tests`.
- `spec.md`, "Lo que cambió al implementar", etapa 11: enlace a esta revisión y ✅ de Horacio para `pickDefaultRefundCashSource`.
- `agent-os/refactor-log.md`: fila de la etapa 11.
- `agent-os/audits/launch-roadmap-2026-11.md`, R-16: la etapa 10 está mergeada y la 11 está en tests. `pos-point-13-later-payments.md:144` ya remitía a §4.9 desde la etapa 8a.

## Tests para el tester

Componentes (con `render-with-intl` y sin mockear `next-intl`). Las acciones se mockean con `mock-barrel-exports` si hace falta.
1. `RefundCashSourceField`: sin turno y empleado → "Efectivo de la caja" deshabilitado y "Abrí una caja…"; sin turno y dueño → habilitado y, al elegirlo, "Queda sin caja."; supervisor no dueño sin turno → deshabilitado; con turno y monto mayor (acción mock `exceedsExpected: true`) → aviso ámbar después del debounce; la acción falla → sin aviso; "Fuera de la caja" → no se llama a la acción.
2. `OrderRefundDialog`: con `cashContext` ausente o `DISABLED` → sin selector y `createOrderRefundAction` recibe el input sin la clave `cashSource`; con `OPTIONAL` → selector y `cashSource` en el input; con un pago de MP con `mpPaymentId` → sin selector en ningún modo.
3. `CancelOrderDialog`: con seña y "Devolver" → selector solo si el modo no es `DISABLED`; con "Retener" → sin selector y sin `cashSource`; sin seña → sin selector. Al reabrir el diálogo, el medio vuelve a `defaultCashSource`.
4. `pickDefaultRefundCashSource` (pura): con turno y `CASH` → `CASH_DRAWER`; con turno y solo tarjeta → `OUTSIDE_DRAWER`; sin turno y `CASH` → `OUTSIDE_DRAWER`.
5. `isCounterCashBlocked` / `AddPaymentDialog`: `REQUIRED` + empleado sin turno → sin "Efectivo" en las opciones, con el texto explicativo y el primer método por defecto; `OPTIONAL` sin turno → con "Efectivo"; `REQUIRED` + dueño sin turno → con "Efectivo"; `REQUIRED` + empleado con turno → con "Efectivo".
6. `getPaymentShiftAccess` y `PaymentCardRow`: turno abierto de otro cajero, sin supervisar → sin "Cambiar método" ni "Anular"; el mismo como supervisor → con los botones; turno propio abierto → con los botones; turno `CLOSED` o `CONFLICT` sin supervisar → sin los botones; como supervisor → "Anular" abre `VoidPaymentReasonDialog`, que no envía con el motivo vacío y manda `reason` cuando lo tiene; pago sin turno → `ConfirmDialog` de siempre, sin `reason`.
7. `ChangePaymentMethodDialog` con `closedShift` → aviso "Se registra como ajuste del turno de X del …", motivo obligatorio y `reason` en el input; sin `closedShift` → sin campo de motivo y sin la clave `reason`.
8. Línea de caja de `PaymentCardRow`: `DISABLED` → no aparece ni "Sin caja" ni la caja (también cuando el pago tiene turno); `OPTIONAL` → "Caja principal · turno de Ana" con turno y "Sin caja" sin turno; cajero anonimizado → solo el nombre de la caja.
9. `getOrderDetailCashContextData`, en `*.dbtest.ts` o con un `prisma` de mentira que anote las consultas: fuera de la bandera y sin pagos con turno → no consulta `storeCashSettings`, `cashShift` ni `user`; con la bandera y `DISABLED` → no busca el turno abierto; un pago con turno de otra tienda no aparece en `paymentShifts`.
10. `useRefundCashCheck`: con `enabled` falso o monto 0, `NaN` o `undefined` → no llama y devuelve `false`; dos montos seguidos → una sola llamada, con el último.

## Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/stage-11-code-review-1.md` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/spec.md`
- `agent-os/refactor-log.md`
- `agent-os/audits/launch-roadmap-2026-11.md`
