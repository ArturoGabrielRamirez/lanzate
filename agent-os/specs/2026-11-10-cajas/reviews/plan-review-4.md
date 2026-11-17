# Revisión del plan 4: solo la etapa 16 ("Pagos a proveedor con plata asignada")

Fecha: 2026-11-15. Rama: `feature/cash-supplier-payments` (desde `dev` v0.107.18, sin cambios).
Alcance: `tasks.md:609-633` y `spec.md` §4.8 (`:876-888`) con lo que cita (§4.0, §4.3, §4.5, §4.7, §4.13, §4.17, §4.18, §7, §9.1), contra el código de hoy.
No se tocó código ni el plan.

## 1. Resultado

**BLOQUEADO** (por la regla del estándar: hay hallazgos importantes).

En concreto:
- **No hay ningún bloqueante de esquema ni de bloqueos.** No hace falta migración. El orden de §4.0 para estas acciones no genera ciclos con lo ya implementado.
- **La etapa se puede implementar**, pero no "tal como está escrita": el texto de `tasks.md` y de §4.8 deja sin decidir cosas que hoy el código obliga a decidir (hallazgos 1 a 9). Todas se resuelven corrigiendo el plan con el texto que propongo en la sección 6, más cuatro respuestas de producto (sección 4).
- Una tarea de la etapa ya está hecha (hallazgo 10) y otra sobra (hallazgo 11).

## 2. Qué existe y qué falta (para no duplicar)

### Ya existe (no se vuelve a crear)

| Pieza | Dónde |
|---|---|
| Modelo `CashSupplierPayment`, enum `SupplierPaymentStatus`, `CashMovement.supplierPaymentId` único | `prisma/schema.prisma:2319-2323`, `:2564-2589`, `:2538`, `:2553`; migración `20261111003049_add_cash_registers` |
| Bloqueo de la fila del pendiente | `features/cash-registers/data/cash-locks.data.ts:353-363` (`lockSupplierPaymentData`; hoy nadie la llama) |
| Filas de §4.0 de los cuatro caminos, en el JSDoc | `cash-locks.data.ts:46-49` |
| Escritura del aporte con la caja libre | `data/record-register-cash-between-shifts.data.ts:20-46` |
| Insert de un movimiento en un turno | `data/cash-movement.data.ts:43-64` (`createCashMovementData`) y `:33-36` (`getCashShiftExpectedRevealedAtData`) |
| Pendientes de la caja en el turno propio | `data/get-cash-shift-summary.data.ts:73-77`, tipo `CashShiftPendingSupplierPaymentRow` (`types/cash-registers.types.ts:191-197`) |
| Lista de pendientes en el panel del POS (solo lectura) | `components/pos/pos-cash-shift-panel.tsx:109-126` |
| Lista de pendientes en el paso 1 del cierre (solo lectura) | `components/pos/close-step-checklist.tsx:54-66` |
| **Pendientes en el ticket de cierre** | `data/get-cash-shift-receipt.data.ts:70-72`, `components/print/cash-shift-receipt.tsx:175-180`, textos `messages/es.json:2252-2253` (etapa 12) |
| Pendientes en el mail de cierre | `utils/build-cash-shift-closed-email-props.ts:98-102`, `constants/cash-shift-email.constants.ts:61` (etapa 15) |
| Archivar caja bloquea por pendientes | `services/archive-cash-register.service.ts:53-55`, `data/archive-cash-register.data.ts:29-32` |
| Archivar sucursal bloquea por pendientes | `data/get-branch-cash-blockers.data.ts:36-44`, `services/branch-cash-blockers.service.ts:49` |
| Cerrar tienda anota los pendientes | `data/get-store-cash-leftovers.data.ts:24-38` |
| Autocompletado de proveedor (ya lee `CashSupplierPayment` y deja pasar al supervisor) | `data/list-cash-supplier-names.data.ts:23`, `actions/list-cash-supplier-names.action.ts:25`, `components/pos/cash-supplier-name-field.tsx` |
| Texto del aviso y el `kind` | `messages/es.json:4701`, `messages/en.json:4697`, `constants/cash-registers.constants.ts:51`, `types/cash-registers.types.ts:1501` |

### Falta (todo esto es de la etapa 16)

- **Datos:** crear, corregir, marcar pagado y cancelar un pendiente; leer `storeId`/`registerId` de un pendiente sin bloqueo; leer el turno abierto de una caja (hoy solo existe `cashRegisterHasOpenShiftData`, que devuelve un booleano: `archive-cash-register.data.ts:23-26`).
- **Servicios y acciones:** `assign`, `update`, `pay`, `cancel` (no existe ninguno).
- **Esquemas Yup:** ninguno.
- **Eventos:** ningún miembro de `CashEvent` (`types/cash-registers.types.ts:476-485`) sirve para pagos a proveedor; `dispatch-cash-alert.service.ts` no tiene rama que emita `SUPPLIER_PAYMENT_DIFFERENCE` (`:50-52` lo dice).
- **Errores:** no existen `SUPPLIER_PAYMENT_NOT_PENDING` ni `SUPPLIER_PAYMENT_NOT_FOUND` en `constants/messages.ts`.
- **Historial de actividad:** no hay acciones para pagos a proveedor (`features/global/constants/activity-log.constants.ts:57-67`).
- **Interfaz:** ningún diálogo; la pantalla de cajas no recibe pendientes (`data/list-store-cash-registers.data.ts:35-70` no los lee) y la fila no tiene botón (`components/admin/cash-register-row.tsx:52-55`).
- **Textos:** diálogos, botones, errores, éxitos, acciones del historial.

## 3. Tabla de cobertura (requisitos de la etapa 16)

| Requisito | Spec | Etapa / estado |
|---|---|---|
| §8 Asignar: proveedor, monto, nota, en una caja (dueño o supervisor) | 4.8 `:878` | 16, falta |
| §8 "Si la plata entra en ese momento, ingreso Aporte del dueño" | 4.8 `:880-882` | 16, falta. Ver hallazgos 3 y 6 |
| §13.4 Aporte con la caja libre | 4.8 `:882`, 4.17 | 16, falta; la pieza de datos está (etapa 5) |
| §8 "de los $X en caja, $Y reservados para Arcor" | 4.8 `:888` | 16, falta. No dice dónde: hallazgo 8 |
| §8 Resolver: cualquier turno de esa caja ve y marca pagado con el monto real; egreso vinculado | 4.8 `:885` | 16, falta. Ver hallazgo 2 |
| §8 Monto distinto: queda marcado ("pagado $2.000 más" / "sobraron $10.000") y avisa | 4.8 `:885`, 4.13 `:983` | 16, falta. El texto actual no dice el monto: hallazgo 5 |
| §8 El proveedor no vino: pasa de turno en turno; el dueño lo cancela | 4.8 `:886` | 16, falta (la lectura ya pasa de turno: resumen por caja) |
| S4 Corregir mientras siga pendiente, solo dueño o supervisor | 4.8 `:884` | 16, falta. Sin campos definidos: hallazgo 6 |
| S7 Archivar caja o sucursal exige resolver los pendientes | 4.2, 4.12 | Hecho (etapas 5 y 14b) |
| Q3 Cerrar tienda no exige resolverlos; se anotan | 4.12 | Hecho (14b) |
| S12 Pendientes en el ticket | 6.3 | **Hecho (etapa 12)**. Hallazgo 10 |
| §11 "Movimientos de caja" resuelve pendientes; "Supervisar cajas" asigna | §7 `:1198-1200` | 16, falta. Ver hallazgo 2 |
| §12 Aviso por monto distinto del asignado | 4.13 | 16, falta el emisor. Hallazgo 5 |
| §8 Al cerrar: "¿Registraste todos los pagos…?" y deja agregarlos | 4.5, 6.1 | Hecho para movimientos (etapa 10). Para pendientes solo los lista: hallazgo 8 |
| R5 El dueño siempre puede todo | §7 `:1208` | Ver hallazgo 2 |

## 4. Hallazgos

### 1. (importante) Anular el egreso de un pendiente pagado no está en el plan
- **Dónde:** `features/cash-registers/services/void-cash-movement.service.ts:43-48,68`; `cash-locks.data.ts:370-382` (`lockCashMovementData` no lee `supplier_payment_id`); `spec.md:866-870`, `:885`.
- **Qué pasa:** "Marcar pagado" crea un egreso `SUPPLIER_PAYMENT` en el turno. Ese egreso se puede anular como cualquier movimiento (hoy solo se excluyen `CLOSING_WITHDRAWAL` y los movimientos sin turno). Si el cajero lo anula, la plata vuelve al esperado pero el pendiente sigue `PAID`: desaparece de todas las listas, la plata queda en la caja sin dueño y nadie la puede volver a pagar. Es el camino más probable de error (el cajero tipeó mal el monto y "anula para corregir", S3).
- **Además:** si se optara por devolver el pendiente a `PENDING`, el movimiento anulado conserva `supplier_payment_id`, que es único (`schema.prisma:2538`): el segundo pago fallaría con `P2002`.
- **Propuesta:** decidirlo (pregunta P2). Recomiendo (b): al anular un egreso con `supplierPaymentId`, en la misma transacción el pendiente vuelve a `PENDING` (`paidAmount`, `resolvedAt` y `resolvedByUserId` en `null`) y el movimiento anulado queda con `supplierPaymentId = null`. Orden: tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → pendiente `NO KEY UPDATE`. No hay ciclo: pagar toma turno → pendiente y después **inserta** un movimiento nuevo (no espera ninguna fila de movimiento ajena); corregir y cancelar toman solo el pendiente.

### 2. (importante) "Turno abierto propio en esa caja" deja afuera al dueño y contradice a §4.7 y a R5
- **Dónde:** `spec.md:885` y `:1198`; `services/create-cash-movement.service.ts:32-35`; requisitos §11 y R5.
- **Qué pasa:** §4.8 pide, para marcar pagado, `can_record_cash_movements` **y** turno abierto propio en esa caja. Registrar cualquier otro egreso en un turno ajeno sí lo pueden hacer el dueño y un supervisor (`create-cash-movement.service.ts:32-35`). Con el texto actual, si Ana tiene la caja abierta y el dueño le paga al proveedor, el dueño no puede marcarlo: tiene que pedírselo a Ana o registrar un egreso suelto y cancelar el pendiente a mano. Además el plan no dice cómo encuentra el servicio el turno (la entrada no trae `shiftId`).
- **Propuesta:** pregunta P1. Recomiendo la misma regla que los movimientos: el egreso va al turno abierto **de la caja del pendiente**; puede marcarlo el cajero de ese turno con `can_record_cash_movements`, o el dueño o un supervisor. Sin turno abierto en la caja, nadie paga (error nuevo `SUPPLIER_PAYMENT_SHIFT_REQUIRED`). El servicio lee el turno abierto de la caja (lectura simple), lo toma `SHARE` y revalida `OPEN`.

### 3. (importante) Los dos movimientos nuevos no dicen qué va en `recordedAfterReveal` ni en `reason`
- **Dónde:** `spec.md:881`, `:885`; `data/cash-movement.data.ts:43-64` (`recordedAfterReveal` y `reason` son obligatorios); `spec.md:835` ("todo movimiento nuevo del turno queda con `recordedAfterReveal = true`"); `schema.prisma:2534` (`reason` no admite nulo).
- **Qué pasa:**
  - El egreso de "marcar pagado" y el ingreso del aporte con turno abierto son movimientos del turno. Si se crean con `recordedAfterReveal: false` después de un "Ver diferencia", el aviso `MOVEMENTS_AFTER_REVEAL` no sale y el cierre ciego se puede burlar pagando un pendiente después de ver el esperado.
  - `paySupplierPaymentAction` tiene `reason?` opcional y `assignSupplierPaymentAction` no tiene motivo, pero el movimiento exige uno.
- **Propuesta:** escribirlo en §4.8:
  - los dos leen `getCashShiftExpectedRevealedAtData(tx, shiftId)` bajo el `SHARE` del turno, igual que `create-cash-movement.service.ts:37-38`;
  - egreso: `reason` = el motivo escrito o, si viene vacío, la constante `SUPPLIER_PAYMENT_PAID_REASON = 'Pago a proveedor con plata asignada'`; `supplierName` = el del pendiente;
  - aporte (con turno y con caja libre): `reason` = `` `Aporte para pago a proveedor: ${supplierName}` `` (función `buildSupplierContributionReason` en `utils/`). Son datos generados, como `CLOSING_WITHDRAWAL_REASON` (`constants/cash-registers.constants.ts:19`).

### 4. (importante) En "Sin cajas" el plan rechaza solo el aporte; asignar sin aporte queda permitido y sin salida
- **Dónde:** `spec.md:878-880`, `:1063`; `tasks.md:627`; `services/contribute-register-cash.service.ts:46-47`; `components/admin/cash-register-row.tsx:54`.
- **Qué pasa hoy en las otras acciones:**
  - bandera apagada: toda escritura rechaza con `NOT_AVAILABLE` (`contribute-register-cash.service.ts:38`, `withdraw-register-cash.service.ts:30`, `archive-cash-register.service.ts:28`). §4.18 lista "asignar pagos a proveedor": coherente.
  - modo `DISABLED` con la bandera prendida: "Aportar" rechaza (`DISABLED`) y su botón se esconde; "Retirar" funciona.
- **El problema:** con la bandera prendida y modo "Sin cajas", §4.8 deja asignar **sin** aporte. Ese pendiente no se puede pagar nunca (pagar exige un turno, y en "Sin cajas" no se abren turnos) y bloquea archivar la caja y la sucursal hasta que alguien lo cancele.
- **Propuesta:** pregunta P3. Recomiendo rechazar **toda** asignación en `DISABLED` (`CASH_REGISTERS_ERROR_MESSAGES.DISABLED`), con el modo leído después de la tienda en los dos casos, y esconder el botón "Asignar" igual que "Aportar". Corregir y cancelar siguen funcionando en "Sin cajas" (hacen falta para poder archivar). Pagar no necesita chequeo: sin turno no hay pago.
- **Por modo, con la propuesta:**

  | | Sin cajas (o bandera apagada) | Opcional | Obligatorio |
  |---|---|---|---|
  | Asignar (con o sin aporte) | Rechaza (`notAvailable` sin bandera, `disabled` con bandera) | Sí | Sí |
  | Corregir, cancelar | Sí con bandera; sin bandera no hay pendientes | Sí | Sí |
  | Marcar pagado | Imposible (no hay turnos) | Con turno abierto en la caja | Igual |

### 5. (importante) El aviso `SUPPLIER_PAYMENT_DIFFERENCE` no tiene evento, y su texto no dice ni el monto ni el proveedor
- **Dónde:** `types/cash-registers.types.ts:476-485`; `services/notify-cash-event.service.ts:20-111`; `services/dispatch-cash-alert.service.ts:54-169`; `messages/es.json:4701`, `messages/en.json:4697`; `features/notifications/utils/format-cash-register-alert-message.ts:19-29`; `tasks.md:632`.
- **Qué pasa:**
  - `tasks.md:618` dice "con `notifyCashEvent`" pero ningún `CashEvent` lleva monto asignado y pagado. Hay que agregar un evento y una rama en el despacho; hacerlo es coherente con cómo quedó la etapa 15 (un evento por hecho, el despacho decide si avisa). No hay que llamar a `fireNotification` desde el servicio.
  - El texto de hoy es "Se pagó a un proveedor desde {register} ({branch}) un monto distinto del asignado". La prueba manual (`tasks.md:632`) espera `"pagado $2.000 más"` y el requisito §8 pide que quede marcado con el monto. Así como está, el paso 3 de la prueba manual no se cumple.
  - Si el pago se emite como `MOVEMENT_CREATED`, además dispara `LARGE_EXPENSE` cuando supera el umbral: dos avisos por un pago que el dueño mismo asignó (pregunta P4).
- **Propuesta:**
  - Cuatro eventos nuevos en `CashEvent`: `SUPPLIER_PAYMENT_ASSIGNED`, `SUPPLIER_PAYMENT_UPDATED`, `SUPPLIER_PAYMENT_PAID` (`shiftId`, `registerId`, `supplierPaymentId`, `movementId`, `supplierName`, `assignedAmount`, `paidAmount`) y `SUPPLIER_PAYMENT_CANCELLED`.
  - `notifyCashEvent`: un `fireLog` por cada uno (hallazgo 7).
  - `dispatchCashAlertService`: rama `SUPPLIER_PAYMENT_PAID`: si `round2(paidAmount − assignedAmount) === 0` no hace nada; si no, `alertSupervisors` con `{ ...basePayload('SUPPLIER_PAYMENT_DIFFERENCE', context, shiftId), difference: paidAmount − assignedAmount, amount: paidAmount, supplierName }`. Los otros tres, a la lista que no avisa (`:165-167`).
  - Texto nuevo (los parámetros `difference`, `amount` y `cashier` ya los pasa el formateador): es `"Se pagó a {supplier} desde {register} ({branch}): {difference} respecto de lo asignado (se pagaron {amount}), en el turno de {cashier}."`; en `"{supplier} was paid from {register} ({branch}): {difference} against the assigned amount ({amount} paid), in {cashier}'s shift."`.
  - Para `{supplier}` hay que tocar dos archivos de la zona de notificaciones (Arturo): `format-cash-register-alert-message.ts` (sumar `supplier: payload.supplierName ?? '?'`) y `notification.types.ts:86-102` (sumar `supplierName?: string`). Es aditivo; `cash-alert-messages.test.ts:42-52` sigue pasando. Si no se quiere tocar esa zona, sacar `{supplier}` del texto y dejar el resto: no hace falta ningún cambio fuera de cajas.
  - Actualizar los comentarios que dicen "sin emisor": `dispatch-cash-alert.service.ts:50-52`, `constants/cash-registers.constants.ts:38-41`.

### 6. (importante) Entradas, validaciones y lecturas que §4.8 no define
- **Dónde:** `spec.md:878-887`; `cash-locks.data.ts:353-363`; `data/list-openable-registers.data.ts:55-60`.
- **Qué falta escribir** (un implementador que sigue el texto al pie de la letra tendría que inventarlo):
  1. **Campos de corregir:** §4.8 no lista la entrada de `updateSupplierPaymentAction`. Propongo `{ supplierPaymentId, supplierName, assignedAmount, note? }`. No cambia de caja. Corregir el monto no toca el aporte ya registrado.
  2. **Límites:** `supplierName` 1-120; `assignedAmount` y `paidAmount` > 0, 2 decimales, ≤ `ORDER_MAX_TOTAL` (§3.2 `spec.md:168`: son montos de una sola operación, no `CASH_AMOUNT_MAX`); `note` y los motivos ≤ 500; el motivo de cancelar, 1-500 obligatorio.
  3. **Estado bajo el bloqueo:** `lockSupplierPaymentData` devuelve solo `id`, `storeId` y `registerId`. Para "solo `PENDING`" y para el aviso hace falta `status`, `assignedAmount` y `supplierName`. Propongo ampliar su `SELECT` y su tipo (nadie la usa todavía).
  4. **Antes de la transacción:** pagar toma el turno antes que el pendiente, así que necesita la caja del pendiente sin bloquearlo: función nueva `getSupplierPaymentLockTargetsData(id)` (`storeId` y `registerId`, inmutables), igual que `getCashRegisterLockTargetsData`. Corregir y cancelar la usan para saber contra qué tienda chequear el permiso.
  5. **"Bloqueada por el plan":** se decide con `listOpenableRegistersData(storeId, branchId, tx)` después de tomar la caja, como hace `contribute-register-cash.service.ts:60-63`. `PLAN_BLOCKED` o ausente → `REGISTER_UNAVAILABLE`. `IN_USE` es válido para asignar.
  6. **Turno abierto de la caja:** función nueva `getOpenCashShiftIdOfRegisterData(db, registerId)`.
  7. **Modo de bloqueo de la caja al asignar:** se elige **antes** de tomarla (`contributeNow ? 'NO KEY UPDATE' : 'SHARE'`). Nunca tomar `SHARE` y después subir a `NO KEY UPDATE` (dos asignaciones a la vez se trabarían entre sí).
  8. **Permiso adentro de la transacción:** solo en pagar (el del turno, como `create-cash-movement.service.ts:32-35`). Asignar, corregir y cancelar chequean `can_supervise_cash_registers` en la acción con `requireStoreAccessForAction`, como `contribute-register-cash.action.ts:32`.
  9. **`revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`** en las cuatro acciones (faltó en la 14a y fue hallazgo importante).
  10. **Errores nuevos:** `SUPPLIER_PAYMENT_NOT_FOUND`, `SUPPLIER_PAYMENT_NOT_PENDING`, `SUPPLIER_PAYMENT_SHIFT_REQUIRED`. Los códigos del spec `CASH_REGISTERS_DISABLED`, `CASH_REGISTER_UNAVAILABLE` y `CASH_REGISTERS_NOT_AVAILABLE` en el código son `CASH_REGISTERS_ERROR_MESSAGES.DISABLED`, `.REGISTER_UNAVAILABLE` y `.NOT_AVAILABLE`.

### 7. (importante) Quién corrigió y qué cambió no queda en ningún lado; falta el historial de actividad
- **Dónde:** `schema.prisma:2573-2577`; `features/global/constants/activity-log.constants.ts:57-67`; `messages/es.json:7849-7861`.
- **Qué pasa:** el modelo guarda quién creó, quién resolvió y cuándo, el monto pagado y el motivo de cancelación. **No** guarda quién corrigió un pendiente ni los valores anteriores (S4). No hace falta una columna: alcanza con el historial de actividad, que es lo que usan las demás acciones de cajas. Pero el plan no lo pide, y ya pasó una vez que una acción nueva sin su texto rompía el Historial en cualquier tienda (hallado en la prueba manual de la etapa 7, `d61bb6f34`).
- **Propuesta:** cuatro acciones nuevas, `CASH_SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED`, con `entityType: CASH_REGISTER` y `entityId: registerId`, y `metadata` (proveedor, montos; en corregir, antes y después; en cancelar, el motivo). Textos en `activityLog.actions` de `es.json` y `en.json`. `activity-log.constants.ts` es archivo compartido: **avisar a Arturo** (como se hizo en la etapa 18).

### 8. (importante) La interfaz no dice dónde va cada cosa
- **Dónde:** `tasks.md:619`; `spec.md:888`, `:1157`, `:1174` (§6.3 no nombra pagos a proveedor); `data/list-store-cash-registers.data.ts:35-70`; `components/admin/cash-registers-page-content.tsx`.
- **Qué falta:** qué diálogo va en el POS y cuál en la pantalla de cajas; cómo llegan los pendientes a la pantalla de cajas (hoy no los lee); dónde va "de los $X en caja, $Y reservados"; qué ve un `can_manage_branches` que no supervisa.
- **Propuesta** (detalle en la sección 7):
  - **POS (panel y paso 1 del cierre):** la lista que ya existe gana un botón "Pagar" por fila, visible con `canRecordMovements`. Solo el diálogo de pagar vive en el POS.
  - **Pantalla de cajas:** asignar, corregir y cancelar (y "Pagar" en una caja en uso, si P1 es (b)). Los pendientes llegan en `listStoreCashRegistersData`, **solo si quien mira supervisa** (§7 `spec.md:1199`); para los demás, lista vacía.
  - **"Reservados":** en el panel del POS solo si hay `shift.expected` (con cierre ciego el cajero ve la lista sin la suma, `spec.md:888`); en la pantalla de cajas, una línea en la fila de la caja.
- **Componentes globales** (`agent-os/refactor-log.md` §2): `Dialog` con `responsive="drawer-mobile"` y `DialogContent size="sm"`, `Button`, `CancelButton`, `NumberField` con `prefix="$"` y sin stepper, `InputField` (también `as="textarea"`), `CheckboxField` para "La plata entra ahora", `Badge`, `IndustrialTableShell` + `IndustrialTableRow` con el grid en `constants/cash-registers-table.constants.ts`, `EmptyState size="compact"`, `formatCurrency`, y `CashSupplierNameField` (ya existe). El plan no pide ningún control nativo. Cancelar no puede ser `ConfirmDialog`: lleva un motivo obligatorio.

### 9. (importante) Los diálogos nuevos del POS caen en el hallazgo abierto de los atajos (se comen la `q` y la `w`)
- **Dónde:** `features/global/hooks/use-keyboard-shortcuts.ts:263-286`; `features/sales/components/pos-page-content.tsx:292-294`; `HALLAZGOS.md:238-244`.
- **Causa, leída en el código:** `Q` y `W` están registrados con `enableOnFormTags: true` y solo se frenan si el foco está en el buscador del POS. En cualquier otro campo hacen `preventDefault` y abren el selector de tienda o de sucursal. Las demás letras (`B`, `S`, `L`, `F`, `X`, `C`) usan `enableOnFormTags: false` y no se disparan dentro de un campo. Los atajos solo se apagan con `disabled: isCheckoutOpen` (`pos-page-content.tsx:294`).
- **Efecto en la 16:** el diálogo de pagar del POS tiene un motivo (textarea): una "q" o una "w" no se escribe ("que" queda "ue") y se abre un selector encima. Si además se montara el diálogo de asignar en el POS, un proveedor como "Quilmes" quedaría "uilmes". En la pantalla de cajas no pasa (ahí solo hay atajos numéricos con `enableOnFormTags: false`).
- **Propuesta:** sumar a la etapa una tarea de una línea, en zona del POS (de Horacio): `disabled: isCheckoutOpen || isAnyCashDialogOpen`, con `isAnyCashDialogOpen = isOpenCashShiftDialogOpen || isCloseCashShiftDialogOpen || movementDialogType !== null || supplierPaymentToPay !== null`. Eso cierra también el hallazgo de la etapa 10 para abrir, cerrar y movimientos. Con un test de componente que escriba "que" y "www" en el motivo. No tocar `use-keyboard-shortcuts.ts` (lo usan otras pantallas). El diálogo de anular se abre con el panel abierto: queda fuera de este arreglo y se anota.

### 10. (menor) La tarea 3, "Pendientes en el ticket de cierre", ya está hecha
- **Dónde:** `tasks.md:620`; código de la etapa 12 citado en la sección 2; `__tests__/features/cash-registers/cash-shift-receipt.test.tsx:60`.
- **Propuesta:** sacar la tarea, o dejarla como "verificar que un pendiente creado por la acción nueva aparece en el ticket" (paso de prueba manual). No hay nada que programar.

### 11. (menor) `list-pending-supplier-payments` no tiene quién lo use
- **Dónde:** `tasks.md:618`; `spec.md:887`, `:1199`.
- **Qué pasa:** el POS ya recibe los pendientes en `getMyCashShiftAction` y la pantalla de cajas es de servidor y los puede traer con el resto. Una acción de listado sin uso ya se eliminó una vez (etapa 6, `tasks.md:192`).
- **Propuesta:** no crearla. Anotarlo en "Lo que cambió al implementar". La regla de §7 (cajero con turno en esa caja, o supervisor) se cumple igual: el resumen del turno es del turno propio y la pantalla de cajas los entrega solo a supervisores.

### 12. (importante) Los tests y la prueba manual no alcanzan para "4.8 completo"
- **Dónde:** `tasks.md:625-633`; `spec.md:1298`, `:1321`.
- **Qué falta:**
  - **Unitarios** (el plan no lista ninguno fuera del de orden): esquemas; permisos de las cuatro acciones; `dispatch-cash-alert` para `SUPPLIER_PAYMENT_PAID` (igual monto no avisa; distinto avisa con la diferencia; nunca al actor); `notifyCashEvent` registra las cuatro acciones; componentes con `render-with-intl` (lista con y sin "Pagar", diálogo de asignar con la casilla, diálogo de pagar con el texto de la diferencia, cancelar exige motivo); el test de atajos del hallazgo 9; `cash-registers-screen.test.tsx` y `pos-cash-shift-components.test.tsx` siguen pasando con las props nuevas.
  - **Orden de bloqueos:** §9.1 no lista "Corregir" (mismo camino que cancelar) y pone la lectura del modo solo en el caso de caja libre, cuando §4.8 la pide siempre que hay aporte. Sumar: corregir; lectura del modo en los dos casos con aporte (o en los tres, si P3 es (a)); anular un egreso vinculado (si P2 es (b)); y la afirmación de que ninguna consulta usa `FOR UPDATE`.
  - **Base (`supplier-payments.dbtest.ts`):** sumar corregir un pendiente pagado o cancelado (rechazo), cancelar uno pagado (rechazo), pagar y cancelar a la vez (uno solo), pagar sin turno en esa caja (rechazo), caja bloqueada por el plan (rechazo), asignar en "Sin cajas" sin aporte (según P3), pagar después del "Ver diferencia" marca `recordedAfterReveal`, y anular el egreso (según P2). "Asignar mientras se archiva la caja": un caso secuencial (caja archivada → rechazo) y uno con las dos promesas a la vez que acepte cualquiera de los dos finales válidos y afirme que nunca queda un pendiente en una caja archivada.
  - **Prueba manual:** el paso 3 no dice quién paga, y el aviso excluye al actor (`dispatch-cash-alert.service.ts:26-34`): si paga el dueño, no ve ningún aviso. Faltan corregir, asignar sin aporte, asignar con aporte con un turno abierto, que un cajero no vea "Asignar", y el ticket.
- **Se puede hacer sin SQL:** sí. Tienda de prueba `lo-de-mauri` (`constants/cash-registers-release.constants.ts`), un dueño y un empleado con "Operar caja" y "Movimientos de caja" y sin "Supervisar cajas"; el modo se cambia desde la pantalla de cajas. Los `dbtest` usan la tienda de la lista de prueba dentro de `lanzate_test`, como `cash-registers-admin.dbtest.ts`.

### 13. (menor) Diferencias de nombres entre `tasks.md`, `spec.md` y el código
- `tasks.md:618` pide "`services/` + `actions/`" y no nombra `data/` ni `schemas/`: hacen falta los dos (regla "Prisma solo en `*.data.ts`").
- `spec.md:883` dice que `CASH_SHIFT_REQUIRED_FOR_CONTRIBUTION` ya no existe: confirmado, no está en `constants/messages.ts`.
- `spec.md:1038` nombra bien `recordRegisterCashBetweenShiftsData`; su entrada exige `reason` (hallazgo 3).
- `spec.md:880`: "toma la caja `NO KEY UPDATE` y lee el turno abierto" no dice con qué función (hallazgo 6.6).
- `HANDOFF.md:124` y los dos comentarios del hallazgo 5 dicen "sin emisor": se actualizan al cerrar la etapa.
- `cash-locks.data.ts:46-49` ya tiene las cuatro filas: solo se toca si P2 es (b) (la fila de "Anular movimiento" suma "→ pendiente `NO KEY UPDATE`"), en el JSDoc y en la tabla de `spec.md:672`.
- Los servicios de cajas abren su transacción en el servicio con `prisma.$transaction` (`contribute-register-cash.service.ts:41`): la 16 sigue ese patrón (`feature-pipeline.md` §4). Para tipar el `tx` en los `data` nuevos, `PrismaTransactionClient` de `@/features/global/types`.

### Verificado y sin hallazgos

- **Modelo, sin migración.** Alcanza para asignar (`supplierName`, `assignedAmount`, `note`, `createdByUserId`, `createdAt`), corregir (los mismos campos; `updatedAt`; el autor en el historial, hallazgo 7), pagar (`status`, `paidAmount`, `resolvedAt`, `resolvedByUserId`, y el egreso por `CashMovement.supplierPaymentId`), cancelar (`cancelReason`, `resolvedAt`, `resolvedByUserId`) y para el aporte (un `CashMovement` común). Dinero en `Decimal(14,2)`. Índices `[registerId, status]` y `[storeId, status]` cubren las consultas. `onDelete` según §3.5. El historial de actividad guarda `action` como texto (`schema.prisma:411`), no como enum: las acciones nuevas tampoco piden migración.
- **Bloqueos, sin ciclos.** Revisé cada camino nuevo contra los que ya existen:
  - asignar ↔ archivar caja: `SHARE` o `NO KEY UPDATE` de la caja chocan con el `NO KEY UPDATE` del archivado (`archive-cash-register.service.ts:40`); los dos pasaron antes por tienda y sucursal `KEY SHARE`, en el mismo orden;
  - asignar ↔ archivar sucursal: la sucursal `KEY SHARE` choca con el `FOR UPDATE` de `delete-branch.service.ts:85`; el archivado lee los pendientes después (`get-branch-cash-blockers.data.ts:36`), así que o ve el pendiente o la asignación ve la sucursal cerrada;
  - asignar con aporte ↔ abrir, cerrar, cierre sin conteo y bajas: todos toman caja → turno en ese orden;
  - pagar ↔ cerrar o revelar: `SHARE` contra `NO KEY UPDATE` del turno; quien cierra no pide nada después;
  - pagar ↔ cancelar o corregir: el segundo ve el estado cambiado bajo el `NO KEY UPDATE` del pendiente;
  - los inserts toman `KEY SHARE` sobre tienda, caja, turno y pendiente, que no choca con nada que tomen los caminos de cajas.
- **Pooler en modo transacción.** Todo lo de cajas usa `SET LOCAL lock_timeout` y `pg_advisory_xact_lock` (`cash-locks.data.ts:185`, `:216`). La 16 no necesita ningún advisory.
- **Dependencias de la etapa** (5, 10, 12, 13, 14b): todas hechas (`tasks.md`, líneas `Estado:`).

## 5. Preguntas para el usuario

**P1. ¿Quién puede marcar pagado un pendiente?** (hallazgo 2)
- (a) Solo quien tiene su propio turno abierto en esa caja (texto actual de §4.8). El dueño no puede si el turno es de otro.
- (b) Igual que un egreso común: el cajero del turno abierto de esa caja, o el dueño o un supervisor sobre ese turno.
- **Recomiendo (b):** es la regla de §4.7 y respeta "el dueño siempre puede todo" (R5).

**P2. ¿Qué pasa si se anula el egreso de un pendiente ya pagado?** (hallazgo 1)
- (a) No se puede anular; un error se corrige con un movimiento contrario.
- (b) Se anula y el pendiente vuelve a "pendiente", para pagarlo de nuevo con el monto correcto.
- (c) Dejarlo como está hoy: se anula y el pendiente queda "pagado".
- **Recomiendo (b):** el error típico es tipear mal el monto, y anular es como se corrige cualquier movimiento (S3). (c) deja plata en la caja sin registro de para quién era.

**P3. En una tienda en "Sin cajas", ¿se puede asignar un pendiente sin aporte?** (hallazgo 4)
- (a) No: en "Sin cajas" no se asigna nada. Corregir y cancelar los que ya existen, sí.
- (b) Sí (texto actual): solo se rechaza el aporte.
- **Recomiendo (a):** en "Sin cajas" nadie puede pagarlo y traba el archivado.

**P4. Al marcar pagado un pendiente por un monto mayor al umbral de "egreso grande", ¿sale también ese aviso?** (hallazgo 5)
- (a) Sí, como cualquier egreso.
- (b) No: es un pago que el dueño o un supervisor ya asignó; solo avisa si el monto es distinto.
- **Recomiendo (b).**

## 6. Correcciones al plan, archivo por archivo (texto propuesto)

Las hace `feature-plan-writer`. Escritas con mis recomendaciones a P1 a P4; si el usuario elige otra opción, cambia solo la frase marcada con la pregunta.

### `tasks.md`, etapa 16 (reemplaza `:617-633`)

```markdown
**Avisar a Arturo:** `features/global/constants/activity-log.constants.ts` (cuatro acciones nuevas), `features/notifications/utils/format-cash-register-alert-message.ts` y `features/notifications/types/notification.types.ts` (un parámetro `supplier` aditivo).

**Tareas**
- [ ] `constants/messages.ts` (`SUPPLIER_PAYMENT_NOT_FOUND`, `SUPPLIER_PAYMENT_NOT_PENDING`, `SUPPLIER_PAYMENT_SHIFT_REQUIRED` y cuatro éxitos), `constants/cash-registers.constants.ts` (`SUPPLIER_PAYMENT_PAID_REASON`), `utils/build-supplier-contribution-reason.ts`, tipos en `types/cash-registers.types.ts`.
- [ ] `schemas/supplier-payment.schema.ts`: asignar, corregir, pagar, cancelar y los esquemas de formulario.
- [ ] `data/supplier-payment.data.ts` (`getSupplierPaymentLockTargetsData`, crear, corregir, marcar pagado, cancelar, reabrir), `data/get-open-cash-shift-id-of-register.data.ts`; `lockSupplierPaymentData` devuelve además `status`, `assignedAmount` y `supplierName`; `createCashMovementData` acepta `supplierPaymentId` opcional; `lockCashMovementData` devuelve `supplierPaymentId`.
- [ ] `services/` + `actions/`: `assign-supplier-payment`, `update-supplier-payment`, `pay-supplier-payment`, `cancel-supplier-payment` (orden de 4.0; `revalidatePath` de la pantalla de cajas en las cuatro acciones). No se crea `list-pending-supplier-payments` (no tiene quién la use).
- [ ] `void-cash-movement.service.ts`: anular un egreso con `supplierPaymentId` devuelve el pendiente a `PENDING` y desvincula el movimiento (4.8).
- [ ] Eventos: `SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED` en `CashEvent`; `notifyCashEvent` (un `fireLog` cada uno, acciones nuevas en `activity-log.constants.ts`); `dispatchCashAlertService` emite `SUPPLIER_PAYMENT_DIFFERENCE` desde `SUPPLIER_PAYMENT_PAID`.
- [ ] `data/list-store-cash-registers.data.ts`: cada caja trae sus pendientes solo si quien mira supervisa.
- [ ] `features/cash-registers/components/supplier-payments/`: `pending-supplier-payments-list.tsx` (panel del POS y paso 1 del cierre, con "Pagar"), `pay-supplier-payment-dialog.tsx`, `supplier-payment-form-dialog.tsx` (asignar y corregir), `cancel-supplier-payment-dialog.tsx`, `supplier-payments-table.tsx` (pantalla de cajas, por sucursal). Botón "Asignar pago a proveedor" en `cash-register-row.tsx`.
- [ ] `features/sales/components/pos-page-content.tsx`: monta el diálogo de pagar y apaga los atajos del POS con cualquier diálogo de cajas abierto (cierra el hallazgo del 2026-11-15 de `HALLAZGOS.md`).
- [ ] `messages/es.json` y `messages/en.json`: `store.cashRegisters.supplierPayments.*`, `errors.cashRegisters.*`, `success.cashRegisters.*`, `activityLog.actions.*`, y el texto de `SUPPLIER_PAYMENT_DIFFERENCE` con la diferencia y el proveedor.

**Criterio de terminado:** 4.8 completo; el archivado de cajas y sucursales ya bloquea por pendientes (etapas 5 y 14b); los pendientes ya salen en el ticket y en el mail (etapas 12 y 15).

**Tests de la etapa**
- Unitarios: esquemas; permisos de las cuatro acciones; `dispatch-cash-alert` (monto igual no avisa, distinto avisa con la diferencia, nunca al actor, sin `LARGE_EXPENSE`); `notifyCashEvent` registra las cuatro acciones; lista, diálogos y tabla con `render-with-intl`; escribir "que" y "www" en el motivo del diálogo de pagar con el POS montado.
- `.../lock-order/supplier-payments-lock-order.test.ts` (9.1): asignar sin aporte, con aporte y turno, con aporte y caja libre (los tres leen el modo después de la tienda); corregir; cancelar; pagar; anular un egreso vinculado; ninguna consulta con `FOR UPDATE`.
- `__tests__/features/cash-registers/supplier-payments.dbtest.ts`: asignar con aporte con turno abierto (ingreso en el turno) y con la caja libre (ingreso sin turno, `lastClosedCash` sube; el próximo turno abre sin diferencia); asignar en "Sin cajas" rechazado, con y sin aporte; caja bloqueada por el plan o archivada, rechazo; asignar y archivar la caja a la vez (nunca queda un pendiente en una caja archivada); pagar dos veces a la vez (uno solo); pagar y cancelar a la vez (uno solo); pagar sin turno abierto en la caja, rechazo; pagar después de "Ver diferencia" marca `recordedAfterReveal`; monto distinto guarda `paidAmount`; corregir y cancelar solo en `PENDING`; anular el egreso devuelve el pendiente y deja pagarlo otra vez.

**Prueba manual** (en la tienda de prueba, modo "Opcional"; un dueño y un cajero con "Operar caja" y "Movimientos de caja", sin "Supervisar cajas")
1. Como dueño, en Cajas, con la Caja principal **libre**, "Asignar pago a proveedor": $90.000 a "Arcor", con "La plata entra ahora". El efectivo de la caja sube $90.000 y la fila dice "$90.000 reservados".
2. Corregir ese pendiente a $91.000 y volver a $90.000: la lista muestra cada cambio.
3. Como cajero, abrir esa caja: "En el cierre anterior quedaron $X" ya incluye los $90.000; contar eso no pide motivo. El panel lista "Arcor · $90.000" con el botón "Pagar". El cajero no ve "Asignar" en ningún lado.
4. Como cajero, "Pagar" por $92.000, escribiendo en el motivo una frase con "q" y "w": el texto queda completo, aparece el egreso en los movimientos y el pendiente sale de la lista. Como dueño: llega el aviso con "+$ 2.000,00".
5. Como cajero, anular ese egreso: el pendiente vuelve a la lista. Pagarlo por $90.000: no llega ningún aviso.
6. Como dueño, con el turno del cajero abierto, asignar $10.000 a "Quilmes" con "La plata entra ahora": aparece un ingreso "Aporte del dueño" en el turno del cajero.
7. Como dueño, asignar otro sin aporte y cancelarlo con motivo: deja de figurar. Con un pendiente vivo, archivar la caja se rechaza con el mensaje de pendientes.
8. Cerrar el turno con un pendiente vivo: el ticket y el mail lo listan.
9. Como dueño, pasar la tienda a "Sin cajas" (sin turnos abiertos): el botón "Asignar" no aparece; cancelar un pendiente sigue funcionando. Volver a "Opcional".
```

### `spec.md` §4.8 (reemplaza `:878-888`)

```markdown
- **Asignar** (`assignSupplierPaymentAction({ registerId, supplierName, assignedAmount, note?, contributeNow })`): supervisor (chequeado en la acción con `requireStoreAccessForAction`, sobre la tienda de `getCashRegisterLockTargetsData`). Exige la bandera (`NOT_AVAILABLE`, 4.18). `supplierName` 1-120; `assignedAmount` > 0, 2 decimales, ≤ `ORDER_MAX_TOTAL`; `note` ≤ 500.
  - Orden: tienda `KEY SHARE` → `getStoreCashSettingsData(tx)`: `DISABLED` → `DISABLED`, **con o sin aporte** (P3) → sucursal de la caja `KEY SHARE` (`lockOpenBranchForStockData`; cerrada → `errors.branch.notFound`) → caja, con el modo elegido **antes** de tomarla: `NO KEY UPDATE` si `contributeNow`, si no `SHARE` (nunca se sube de uno a otro) → de otra tienda, de otra sucursal o archivada → `REGISTER_UNAVAILABLE` → `listOpenableRegistersData(storeId, branchId, tx)`: ausente o `PLAN_BLOCKED` → `REGISTER_UNAVAILABLE` (hallazgo 17; `IN_USE` es válido).
  - **Sin aporte:** inserta el pendiente. La plata ya está en la caja.
  - **Con aporte**, por el monto asignado, con motivo generado `Aporte para pago a proveedor: <proveedor>`:
    - **caja `IN_USE`:** `getOpenCashShiftIdOfRegisterData(tx, registerId)` (lectura simple: toda apertura y todo cierre esperan en la caja) → turno `SHARE` → `recordedAfterReveal` con `getCashShiftExpectedRevealedAtData` → `createCashMovementData` (`INCOME / OWNER_CONTRIBUTION`, entra en el esperado del turno) → inserta el pendiente;
    - **caja `FREE`** (requisitos §13.4): `recordRegisterCashBetweenShiftsData` (4.17) → inserta el pendiente. El próximo turno lo cuenta al abrir, sin diferencia.
  - Ya no existe `CASH_SHIFT_REQUIRED_FOR_CONTRIBUTION` (hallazgo 2 de la revisión 2).
  - Efectos: `notifyCashEvent({ kind: 'SUPPLIER_PAYMENT_ASSIGNED', … })` (solo historial).
- **Corregir** (S4) (`updateSupplierPaymentAction({ supplierPaymentId, supplierName, assignedAmount, note? })`): supervisor, sobre la tienda de `getSupplierPaymentLockTargetsData`. Tienda → pendiente `NO KEY UPDATE`; no `PENDING` → `SUPPLIER_PAYMENT_NOT_PENDING`. No cambia de caja ni toca un aporte ya registrado. Funciona en "Sin cajas". Efectos: `SUPPLIER_PAYMENT_UPDATED`, con los valores de antes y de después en el historial (el modelo no guarda quién corrigió).
- **Marcar pagado** (`paySupplierPaymentAction({ supplierPaymentId, paidAmount, reason? })`): `can_record_cash_movements` en la acción. El egreso va al **turno abierto de la caja del pendiente** (P1): lo puede marcar el cajero de ese turno, o el dueño o un supervisor, la misma regla que 4.7, chequeada otra vez adentro de la transacción.
  - Orden: tienda → `getOpenCashShiftIdOfRegisterData(tx, registerId)` (sin turno → `SUPPLIER_PAYMENT_SHIFT_REQUIRED`) → turno `SHARE` (ya no `OPEN` → `SHIFT_NOT_OPEN`) → pendiente `NO KEY UPDATE` (dos a la vez: el segundo lo ve `PAID` → `SUPPLIER_PAYMENT_NOT_PENDING`) → egreso `SUPPLIER_PAYMENT` con `supplierPaymentId` (único: segunda red), `supplierName` del pendiente, `recordedAfterReveal` como en 4.7 y `reason` = el motivo o `SUPPLIER_PAYMENT_PAID_REASON` → pendiente `PAID` con `paidAmount`, `resolvedAt`, `resolvedByUserId`.
  - Efectos: `notifyCashEvent({ kind: 'SUPPLIER_PAYMENT_PAID', … })`: historial y, si `paidAmount ≠ assignedAmount`, aviso `SUPPLIER_PAYMENT_DIFFERENCE` con la diferencia. No sale `LARGE_EXPENSE` (P4).
- **Anular el egreso de un pendiente pagado** (P2, cambio en `voidCashMovementService`, 4.7): tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → pendiente `NO KEY UPDATE`. El movimiento queda anulado y con `supplierPaymentId = null`; el pendiente vuelve a `PENDING` (`paidAmount`, `resolvedAt`, `resolvedByUserId` en `null`). En un turno cerrado, además el ajuste `MOVEMENT_VOIDED` de siempre.
- **Cancelar** (`cancelSupplierPaymentAction({ supplierPaymentId, reason })`, motivo 1-500): supervisor, solo `PENDING`; tienda → pendiente `NO KEY UPDATE`. Guarda `cancelReason`, `resolvedAt`, `resolvedByUserId`. Funciona en "Sin cajas". Si el dueño se lleva la plata, registra aparte un "Retiro del dueño" (§8) o usa "Retirar efectivo" si la caja está libre. Efectos: `SUPPLIER_PAYMENT_CANCELLED`.
- **Listar:** sin acción propia. El cajero los recibe en `getMyCashShiftAction` (los de la caja de su turno); la pantalla de cajas los recibe en `listStoreCashRegistersData`, solo si quien mira supervisa.
- **Dónde se ve:** panel del POS y paso 1 del cierre (lista con "Pagar"); pantalla de cajas (botón "Asignar" en la fila de la caja, oculto en "Sin cajas" y en cajas bloqueadas por el plan; tabla de pendientes por sucursal con corregir, cancelar y, en una caja en uso, pagar). "De los $X en caja, $Y están reservados para …": en el panel solo si quien mira ve el esperado (sin sumas para el cajero con cierre ciego); en la pantalla de cajas, en la fila de la caja.
```

### `spec.md`, otros puntos

- `:672` (tabla de 4.0, "Anular movimiento"): `tienda → turno SHARE → movimiento NO KEY UPDATE → (egreso de un pendiente pagado) pendiente NO KEY UPDATE → (turno cerrado) ajuste [turno]`. Lo mismo en el JSDoc de `cash-locks.data.ts:45`.
- `:673-674`: sumar "→ (lectura del modo)" después de la tienda en las dos filas de asignar.
- `:676`: `tienda → (lectura del turno abierto de la caja) → turno SHARE → pago NO KEY UPDATE → egreso [tienda, caja, turno, pago] → update del pago`.
- `:983` (4.13): el `payload` de `SUPPLIER_PAYMENT_DIFFERENCE` lleva `difference`, `amount` y `supplierName`.
- `:1063` (4.18): sin cambios (asignar ya está en la lista).
- `:1174` (6.3): sumar "asignar, corregir y cancelar pagos a proveedor (supervisor)" y la tabla de pendientes por sucursal.
- `:1198-1199` (§7): "marcar pagado un pago a proveedor: `can_record_cash_movements` y ser el cajero del turno abierto de esa caja, o dueño o supervisor"; "ver los pendientes: el cajero en su turno (`getMyCashShiftAction`), o un supervisor en la pantalla de cajas".
- `:1298` y `:1321` (§9): los casos de la lista de tests de arriba.
- §11.1: sumar los tres archivos de zonas de Arturo.

## 7. Lista para el implementador

Con las recomendaciones de P1 a P4. En este orden; cada paso compila solo. Todo bajo `features/cash-registers/` salvo que diga otra cosa. No se crea ninguna migración. No se escribe ningún test (los escribe `feature-tester`).

**A. Constantes, tipos y utilidades**
1. `constants/messages.ts` (modificar): errores `SUPPLIER_PAYMENT_NOT_FOUND: 'errors.cashRegisters.supplierPaymentNotFound'`, `SUPPLIER_PAYMENT_NOT_PENDING: 'errors.cashRegisters.supplierPaymentNotPending'`, `SUPPLIER_PAYMENT_SHIFT_REQUIRED: 'errors.cashRegisters.supplierPaymentShiftRequired'`; éxitos `SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED` (`'success.cashRegisters.supplierPaymentAssigned'`, etc.).
2. `constants/cash-registers.constants.ts` (modificar): `SUPPLIER_PAYMENT_PAID_REASON = 'Pago a proveedor con plata asignada'`; actualizar el comentario de `:38-41`.
3. `utils/build-supplier-contribution-reason.ts` (crear): `buildSupplierContributionReason(supplierName: string): string`.
4. `features/global/constants/activity-log.constants.ts` (modificar, zona compartida): `CASH_SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED`, después de `CASH_SHIFT_COUNT_CORRECTED`.
5. `types/cash-registers.types.ts` (modificar): entradas y resultados de los cuatro servicios; `LockedSupplierPayment` (`id`, `storeId`, `registerId`, `status`, `assignedAmount`, `supplierName`); `SupplierPaymentLockTargets`; `supplierPaymentId?: string | null` en `CreateCashMovementDataInput`; los cuatro eventos en `CashEvent`; `pendingSupplierPayments: CashShiftPendingSupplierPaymentRow[]` en `CashRegisterSummaryRow`; props de los componentes nuevos; en `PosCashShiftDialogsContextValue`: `supplierPaymentToPay: CashShiftPendingSupplierPaymentRow | null`, `openPaySupplierPaymentDialog(payment)`, `closePaySupplierPaymentDialog()`.
6. `features/notifications/types/notification.types.ts` (modificar, zona de Arturo): `supplierName?: string` en `CashRegisterAlertPayload`.

**B. Esquemas**
7. `schemas/supplier-payment.schema.ts` (crear): `assignSupplierPaymentSchema`, `updateSupplierPaymentSchema`, `paySupplierPaymentSchema`, `cancelSupplierPaymentSchema` y sus esquemas de formulario, con los límites del hallazgo 6.2 y los mismos mensajes que `cash-movement.schema.ts`.

**C. Datos**
8. `data/cash-locks.data.ts` (modificar): `lockSupplierPaymentData` selecciona además `status`, `assigned_amount`, `supplier_name`; `lockCashMovementData` selecciona además `supplier_payment_id`; fila de "Void a movement" del JSDoc.
9. `data/cash-movement.data.ts` (modificar): `createCashMovementData` escribe `supplierPaymentId: input.supplierPaymentId ?? null`; función nueva `unlinkCashMovementSupplierPaymentData(tx, movementId)`.
10. `data/get-open-cash-shift-id-of-register.data.ts` (crear): `getOpenCashShiftIdOfRegisterData(tx, registerId): Promise<string | null>`.
11. `data/supplier-payment.data.ts` (crear): `getSupplierPaymentLockTargetsData(id)`, `createSupplierPaymentData(tx, input)`, `updateSupplierPaymentData(tx, id, input)`, `markSupplierPaymentPaidData(tx, id, { paidAmount, resolvedByUserId })`, `cancelSupplierPaymentData(tx, id, { cancelReason, resolvedByUserId })`, `reopenSupplierPaymentData(tx, id)`. Ninguna toma bloqueos.
12. `data/list-store-cash-registers.data.ts` (modificar): si `viewerIsSupervisor`, una consulta `cashSupplierPayment.findMany({ where: { storeId, status: 'PENDING' }, orderBy: { createdAt: 'asc' } })` agrupada por `registerId`; si no, `[]` en cada caja.

**D. Servicios** (cada uno abre su transacción con `prisma.$transaction(..., STOCK_TRANSACTION_OPTIONS)` y `SET LOCAL lock_timeout = '10s'`, como `contribute-register-cash.service.ts`; `notifyCashEvent` después del commit)
13. `services/assign-supplier-payment.service.ts` (crear): pasos de §4.8 "Asignar" de la sección 6.
14. `services/update-supplier-payment.service.ts` (crear).
15. `services/pay-supplier-payment.service.ts` (crear).
16. `services/cancel-supplier-payment.service.ts` (crear).
17. `services/void-cash-movement.service.ts` (modificar): después de `voidCashMovementData`, si el movimiento tenía `supplierPaymentId`: `lockSupplierPaymentData` → `reopenSupplierPaymentData` → `unlinkCashMovementSupplierPaymentData`.
18. `services/notify-cash-event.service.ts` (modificar): cuatro ramas con `fireLog` (`entityType: ENTITY_TYPES.CASH_REGISTER`, `entityId: event.registerId`, `metadata`).
19. `services/dispatch-cash-alert.service.ts` (modificar): rama `SUPPLIER_PAYMENT_PAID` del hallazgo 5; las otras tres junto a `MOVEMENT_VOIDED` y `REGISTER_CONTRIBUTION`; actualizar el comentario de `:50-52`.
20. `features/notifications/utils/format-cash-register-alert-message.ts` (modificar, zona de Arturo): `supplier: payload.supplierName ?? '?'`.

**E. Acciones** (`'use server'`, `actionWrapper`, `requireAuth`, Yup, `requireStoreAccessForAction`, `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`; copiar la forma de `contribute-register-cash.action.ts`)
21. `actions/assign-supplier-payment.action.ts`: tienda y sucursal con `getCashRegisterLockTargetsData`; permiso `can_supervise_cash_registers`.
22. `actions/update-supplier-payment.action.ts`: tienda con `getSupplierPaymentLockTargetsData` (sin fila → `SUPPLIER_PAYMENT_NOT_FOUND`); `can_supervise_cash_registers`.
23. `actions/pay-supplier-payment.action.ts`: ídem; `can_record_cash_movements`; arma el actor con `getCashActorContext`, como `create-cash-movement.action.ts:32-33`.
24. `actions/cancel-supplier-payment.action.ts`: ídem; `can_supervise_cash_registers`.

**F. Textos** (`messages/es.json` y `messages/en.json`, las mismas claves en los dos, al lado de la clave hermana)
25. `errors.cashRegisters.supplierPaymentNotFound`, `.supplierPaymentNotPending`, `.supplierPaymentShiftRequired`; `success.cashRegisters.supplierPaymentAssigned`, `...Updated`, `...Paid`, `...Cancelled`; `activityLog.actions.CASH_SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED`; `global.accountNotifications.types.CASH_REGISTER_ALERT.SUPPLIER_PAYMENT_DIFFERENCE` (texto del hallazgo 5); `store.cashRegisters.supplierPayments.*` (lista, tabla, tres diálogos, "reservados"); `store.cashRegisters.actions.assignSupplierPayment` y `store.cashRegisters.row.assignSupplierPaymentAria`, `row.reserved`.

**G. Componentes** (en `components/supplier-payments/`, todos con componentes globales; ningún texto fijo)
26. `pending-supplier-payments-list.tsx` (crear): filas "proveedor · nota" y monto; botón `Button size="xs" variant="outline"` "Pagar" si `canPay`; línea "reservados" si recibe `cashInRegister`.
27. `pay-supplier-payment-dialog.tsx` (crear): proveedor y monto asignado; `NumberField` "Cuánto pagaste" (arranca en el asignado, `max={ORDER_MAX_TOTAL}`); texto en vivo "Pagás $X más de lo asignado" o "Sobran $X en la caja", con "se avisa al dueño"; `InputField as="textarea"` motivo opcional; prop `nested`.
28. `supplier-payment-form-dialog.tsx` (crear): `target` = asignar (con la caja) o corregir (con el pendiente); `CashSupplierNameField`, `NumberField`, nota; solo al asignar, `CheckboxField` "La plata entra ahora", con la aclaración según la caja esté libre ("sube el efectivo de la caja") o en uso ("queda como ingreso en el turno abierto").
29. `cancel-supplier-payment-dialog.tsx` (crear): motivo obligatorio y la aclaración de "Retiro del dueño" / "Retirar efectivo".
30. `supplier-payments-table.tsx` (crear): tabla industrial de los pendientes de una sucursal (proveedor y nota, caja, monto, acciones: corregir, cancelar y, si la caja está `IN_USE`, pagar); grid `SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME` en `constants/cash-registers-table.constants.ts`.
31. `components/pos/pos-cash-shift-panel.tsx` (modificar): reemplazar `:109-126` por la lista nueva, con `canPay={canRecordMovements}`, `cashInRegister={shift.expected?.cash}` y `onPay={openPaySupplierPaymentDialog}`.
32. `components/pos/close-step-checklist.tsx` (modificar): reemplazar `:54-66` por la lista nueva con `canPay={canRecordMovements}`; el diálogo de pagar se abre anidado (`nested`), con estado local, igual que el de movimiento (`:68-77`).
33. `context/pos-cash-shift-dialogs-context.tsx` (modificar): estado `supplierPaymentToPay`; abrirlo cierra el panel, igual que `openMovementDialog`.
34. `features/sales/components/pos-page-content.tsx` (modificar): montar `PaySupplierPaymentDialog` junto a `CashMovementDialog` (`:612`), con `onDone={refreshCashShift}`; en `:294`, `disabled: isCheckoutOpen || isOpenCashShiftDialogOpen || isCloseCashShiftDialogOpen || movementDialogType !== null || supplierPaymentToPay !== null`.
35. `components/admin/cash-register-row.tsx` (modificar): botón de ícono "Asignar pago a proveedor" si `canSupervise && mode !== 'DISABLED' && register.status !== 'PLAN_BLOCKED'`; línea "reservados" en la descripción si la caja trae pendientes; prop `onAssignSupplierPayment`.
36. `components/admin/cash-registers-page-content.tsx` (modificar): estados de los tres diálogos; `SupplierPaymentsTable` debajo de la tabla de cajas de cada sucursal, solo si `canSupervise` y hay pendientes; `refresh` al terminar.

**H. Cierre**
37. `bunx tsc --noEmit` y `bunx eslint` sobre los archivos tocados.
38. Anotar en `spec.md` ("Lo que cambió al implementar", etapa 16) lo que difiera, y actualizar `HANDOFF.md:124`.

## 8. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/plan-review-4.md` (este informe, nuevo).

Ningún otro archivo: ni código, ni `spec.md`, ni `tasks.md`.
