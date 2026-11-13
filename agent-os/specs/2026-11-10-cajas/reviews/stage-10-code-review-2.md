# Etapa 10, revisión de código 2

Alcance: solo la corrección de los hallazgos 1 a 6 de `stage-10-code-review-1.md`, sin commitear en `feature/cash-pos-close-and-movements`. El resto de la etapa ya se revisó en la vuelta 1.

Resultado: **LISTO** (0 bloqueantes, 0 importantes, 2 menores nuevos que no frenan la etapa).

## Verificación

- `bunx tsc --noEmit`: 0 errores en todo el repo.
- `bunx eslint` sobre los seis archivos de código de la corrección: 0 errores, 0 avisos.
- Corrí uno por uno, con `bun test <archivo>`, los tests de unidad que tocan lo que cambió: `lock-order/movement-lock-order` (13), `create-cash-movement.schema` (19), `pos-cash-shift-components` (20) y `pos-cash-shift-rules` (24). Pasan los 76. Ninguno es `*.integration.*`.
- El dbtest `payment-changes-and-refunds` (anular en turno cerrado, etapa 8a) no lo corrí: el implementador informa 37/37 en la base local. Revisé a mano que sus actores (`shiftActor`, con `canRecordMovements: true`) siguen pasando la regla nueva.

## Hallazgos de la vuelta 1

1. **Permiso para anular en un turno abierto: resuelto** (`void-cash-movement.service.ts:59-61`).
   - **La regla.** `allowed = closed ? actor.isSupervisor : actor.isOwner || actor.isSupervisor || (isCashier && actor.canRecordMovements)`. Coincide con §7: el cajero del turno abierto necesita `can_record_cash_movements`, y el dueño y el supervisor pasan siempre. Con el turno cerrado pasa solo `isSupervisor`, que ya incluye al dueño (`get-cash-actor-context.service.ts:13`). Es la misma condición que antes para el turno cerrado, así que la etapa 8a no cambia.
   - **El orden de bloqueos de §4.0 no cambió.** Sigue tienda `KEY SHARE`, turno `SHARE`, movimiento `NO KEY UPDATE` y, en un turno cerrado, el ajuste. El cambio está después de los tres bloqueos y antes de escribir, en el mismo lugar que el chequeo anterior.
   - **Otros llamadores.** `voidCashMovementService` tiene un solo llamador en el código de la app (`void-cash-movement.action.ts`). Esa acción no pide permiso en `requireStoreAccessForAction`, así que el `FORBIDDEN` sale del servicio y el diálogo de anular lo reconoce. Los tests que lo llaman directo (`movement-lock-order`, `payment-changes-and-refunds`) usan actores con `canRecordMovements: true` o supervisores.
   - **Docs.** §4.7 y la línea de "Anular" en "Lo que cambió al implementar" quedaron corregidas.
2. **`REVEAL_REQUIRED` recarga: resuelto** (`use-close-cash-shift.ts`, rama `REVEAL_REQUIRED`). `await refresh()` antes de `setStep('count')`. Con la respuesta nueva, `seesExpectedLive` se recalcula y el próximo "Siguiente" revela.
3. **Errores de los diálogos de movimiento y anular: resuelto, con una salvedad** (ver el hallazgo nuevo 1).
   - **Movimiento** (`cash-movement-dialog.tsx:95-98`): con `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, recarga y se cierra. Con `FORBIDDEN`, recarga.
   - **Anular** (`void-cash-movement-dialog.tsx`, `STALE_LIST_ERRORS`): con `MOVEMENT_ALREADY_VOIDED`, `FORBIDDEN`, `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, recarga y se cierra. Cerrarlo también es razonable, porque no queda nada que reintentar. La diferencia con la propuesta está anotada en `HALLAZGOS.md`.
4. **`lineKey` con `mpVerified`: resuelto** (`use-close-cash-shift.ts:36-37`). La clave local ahora es `method:customKey:verified|''`. Lo que se manda al servidor no cambió: se sigue filtrando `!line.mpVerified` y se manda `{ method, customKey, amount }`.
5. **Paso 1 fuera del `<form>`: resuelto** (`close-cash-shift-dialog.tsx:75-79`).
   - `CloseStepChecklist` (y con él los diálogos de movimiento y de anular) queda dentro de `FormProvider`, pero ya no es descendiente del `<form>` en el árbol de React. El `submit` de los formularios anidados no le llega al cierre.
   - El pie con "Cancelar" y "Confirmar" sigue dentro del `<form>`, con los dos `type="button"`, así que en el paso 1 no hay envío posible.
6. **Predicados compartidos: resuelto** (`cash-movement.schema.ts`). `isCategoryValidForType` y `hasSupplierNameIfRequired` los usan `createCashMovementSchema` (a nivel objeto) y `cashMovementFormSchema` (a nivel campo, con `this.parent`). La regla del proveedor ahora lee `SUPPLIER_MOVEMENT_CATEGORIES`, que tiene las mismas dos categorías que antes estaban escritas a mano. Los 19 tests del esquema de la acción siguen pasando.

## Hallazgos nuevos

1. **menor**, `features/cash-registers/components/pos/cash-movement-dialog.tsx:95-97` (con `create-cash-movement.action.ts:32`).
   - **Qué pasa.** El comentario dice que `FORBIDDEN` cubre "permission taken away", pero a un cajero que le sacaron "Registrar movimientos" lo frena antes la acción: `requireStoreAccessForAction(…, 'can_record_cash_movements')` tira `STORE_ERROR_MESSAGES.NOT_FOUND` (`errors.store.notFound`), no `CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN`. En ese caso el diálogo solo muestra el `toast` ("tienda no encontrada") y no recarga. Los botones "Ingreso/Egreso" siguen a la vista hasta la próxima recarga.
   - **Por qué no bloquea.** El servidor rechaza igual, y no se escribe nada.
   - **Propuesta.** Tratar `STORE_ERROR_MESSAGES.NOT_FOUND` como `FORBIDDEN` en ese diálogo: recargar y cerrar. Si no, corregir el comentario para que no prometa ese caso.
2. **menor**, `features/cash-registers/components/pos/close-cash-shift-dialog.tsx:75`.
   - **Qué pasa.** Es una consecuencia del arreglo 3. Si desde el paso 1 del cierre se carga un movimiento y el servidor dice `SHIFT_NOT_OPEN` (un supervisor cerró el turno), el diálogo de movimiento recarga y se cierra. Con la recarga, `shift` queda en `null` y el paso 1 deja de mostrarse (`shift && shift.shiftId === snapshot.shiftId`). El diálogo de cierre queda abierto con el título, el pie y el cuerpo vacío. Si la persona aprieta "Confirmar", el paso 2 o el cierre dan `SHIFT_NOT_OPEN` y recién ahí se cierra (`onShiftGone`).
   - **Por qué no bloquea.** No se escribe nada y se sale solo. Pasa también si el turno se cierra en otra pestaña mientras el paso 1 está abierto y algo recarga.
   - **Propuesta.** En `CloseCashShiftDialog`, si `step === 'checklist'` y ya hay respuesta (`data` no es `null`) pero `shift` es `null` o es otro turno, llamar a `onOpenChange(false)`. No hacerlo en el paso 5, donde quedarse sin turno es lo esperado.

## Preguntas para el usuario

Ninguna.

## Documentación

- `tasks.md`: `Estado: en tests`. La línea cita esta revisión.
- `spec.md`: §4.7 y "Lo que cambió al implementar" (etapa 10) ya los había corregido el implementador, y están bien. No agregué nada: los dos hallazgos nuevos no son diferencias con el plan.
- `HALLAZGOS.md`: dos entradas nuevas, abiertas, una por cada hallazgo nuevo. Las seis de la vuelta 1 ya figuraban como resueltas, y lo verifiqué contra el código.
- `refactor-log.md`: sin cambios. La corrección no agrega ni reemplaza componentes, y la fila de la vuelta 1 sigue valiendo.
- `audits/` y `docs/`: sin cambios. La corrección no cierra nada citado allí.

## Para el tester (casos nuevos de esta corrección)

Unitarios y de servicio:
1. **`voidCashMovementService`, turno abierto** (sumarlo a `lock-order/movement-lock-order.test.ts`, que mockea los datos, o al dbtest):
   - el cajero del turno con `canRecordMovements: false` da `FORBIDDEN` y no llama a `voidCashMovementData`;
   - el cajero del turno con el permiso anula;
   - el dueño (`isOwner`) y un supervisor sin `canRecordMovements` anulan;
   - otro cajero con el permiso, que no es supervisor, da `FORBIDDEN`.
2. **`voidCashMovementService`, turno cerrado:** un supervisor con `canRecordMovements: false` anula y escribe el ajuste `MOVEMENT_VOIDED`. El cajero del turno con el permiso da `FORBIDDEN`.
3. **`cashMovementFormSchema`:**
   - `INCOME` con una categoría de egreso da `MOVEMENT_CATEGORY_INVALID` en `category`;
   - `CLOSING_WITHDRAWAL` da `MOVEMENT_CATEGORY_INVALID`;
   - `SUPPLIER_PAYMENT` y `SUPPLIER_REFUND` sin proveedor (o con solo espacios) dan `SUPPLIER_NAME_REQUIRED` en `supplierName`;
   - otra categoría sin proveedor pasa.

Componentes (con `render-with-intl`):
4. **`useCloseCashShift` ante `REVEAL_REQUIRED`:** al cerrar, llama a `refresh` y espera la respuesta antes de volver al paso 2. Si la respuesta nueva trae `blindClose: true` y `isSupervisor: false`, el próximo "Siguiente" llama a `revealCashShiftCloseAction`.
5. **Declarados con MP verificado y sin verificar** (los dos con `customKey: null`): escribir un monto en "Mercado Pago (sin verificar)", ir al paso 3 y volver al 2. El monto sigue ahí, también si `otherMethods` trae primero la línea sin verificar.
6. **`CashMovementDialog`:**
   - con `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, llama a `onDone` y a `onOpenChange(false)`;
   - con `FORBIDDEN`, llama a `onDone` y el diálogo sigue abierto;
   - con otro error (por ejemplo `AMOUNT_INVALID`), no llama a ninguno de los dos.
7. **`VoidCashMovementDialog`:** con `MOVEMENT_ALREADY_VOIDED`, `FORBIDDEN`, `SHIFT_NOT_OPEN` o `SHIFT_NOT_FOUND`, llama a `onDone` y a `onOpenChange(false)`. Con otro error, a ninguno.
8. **El paso 1 fuera del `<form>`:** con el cierre en el paso 1, abrir el diálogo de movimiento y enviarlo. `closeCashShiftAction` y `revealCashShiftCloseAction` no se llaman, y el paso sigue siendo el 1. Un buen control: en el paso 2, el envío del cierre sí avanza.

Prueba manual:
- Con un empleado de prueba sin "Registrar movimientos" y un turno abierto: "Anular" no aparece. Si un supervisor le carga un ingreso y se llama a la acción a mano, el servidor responde "no tenés permiso".
- Con dos pestañas: anular el mismo movimiento en las dos. La segunda muestra el error, se cierra y la lista queda tachada.
