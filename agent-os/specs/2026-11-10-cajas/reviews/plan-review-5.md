# Revisión del plan 5: solo la etapa 16 ("Pagos a proveedor con plata asignada")

Fecha: 2026-11-17. Rama: `feature/cash-supplier-payments`, al día con `dev` v0.107.19 (etapa 19 integrada).
Alcance: el diff sin commitear de `tasks.md` (etapa 16, `:609-649`), `spec.md` (§4.0, §4.7, §4.8, §4.13, §6.1, §6.3, §7, §9, §9.1, §11.1, "Cambios por revisión 4") y `HANDOFF.md`, contra `reviews/plan-review-4.md` y el código de hoy (etapas 17, 18 y 19 ya en `dev`).
No se tocó código ni el plan.

## 1. Resultado

**BLOQUEADO** (dos hallazgos importantes; el resto, menores).

- La corrección de la vuelta 4 está **bien aplicada**: los 13 hallazgos y P1 a P4 quedaron en `tasks.md` y `spec.md` como se propusieron (tabla de la sección 2). No hay contradicciones internas de nombres, errores, acciones ni modos de bloqueo, y ningún nombre nuevo choca con uno existente.
- Lo que bloquea **no** es la corrección, sino dos cosas nuevas:
  - una deriva real de la etapa 19: un turno `CONFLICT` sin cerrar convive con el turno `OPEN` de la misma caja, y con el plan tal como está, "Pagar" desde el cierre de un `CONFLICT` en la pantalla de cajas mete el egreso en el turno de **otro** cajero (hallazgo 1);
  - un caso de P2 que el informe 4 no vio: anular el egreso de un pendiente pagado cuya caja ya se archivó deja un pendiente que nadie ve ni puede cancelar, y que traba para siempre el archivado de la sucursal (hallazgo 2, con una pregunta de criterio).
- Las etapas 17 y 18 no cambian nada para la 16 (sección 4).
- La "Lista para el implementador" del informe 4 **cambia** (por los hallazgos 1, 2, 4, 5, 6 y por líneas corridas por la etapa 19): va reescrita completa en la sección 8.

## 2. Fidelidad: informe 4 → plan corregido

| Hallazgo / decisión del informe 4 | Dónde quedó | Estado |
|---|---|---|
| 1. Anular el egreso de un pendiente pagado (P2) | `spec.md` §4.7 `:871`, §4.8 `:896`, §4.0 `:672`, §9.1 `:1361`; `tasks.md:626` | OK. Falta en `tasks.md` actualizar la fila del JSDoc de `cash-locks.data.ts:45` (ver hallazgo 8) |
| 2. Quién marca pagado (P1) | §4.8 `:892-894`, §4.0 `:676`, §7 `:1235`; `tasks.md:619` | OK |
| 3. `recordedAfterReveal` y `reason` | §4.8 `:886-888`, `:894` | OK (cita `create-cash-movement.service.ts:37-38`, que hoy está en `:52-53`: hallazgo 8) |
| 4. "Sin cajas" rechaza toda asignación (P3) | §4.8 `:883-884`, tabla `:901-907`, §4.0 `:673-674`, §6.3 `:1212`, §9.1; `tasks.md:619`, prueba 9 | OK. La celda "sin bandera no hay pendientes" es inexacta: hallazgo 3 |
| 5. Eventos y `SUPPLIER_PAYMENT_DIFFERENCE` (P4) | §4.8 `:895`, `:900`; §4.13 `:1007`; §11.1 `:1447`; `tasks.md:627` | OK. Los comentarios "sin emisor" no están en `tasks.md` (hallazgo 8) |
| 6. Entradas, límites, lecturas, modo de bloqueo, permisos, `revalidatePath`, errores | §4.8 `:880-883`, `:891`, `:898-899` | OK, salvo que `getOpenCashShiftIdOfRegisterData` no dice qué estado lee (hallazgo 1) |
| 7. Historial de actividad | §4.8 `:900`, §11.1; `tasks.md:617`, `:627` | OK |
| 8. Interfaz | §4.8 `:910`, §6.1 `:1193`, §6.3 `:1212`; `tasks.md:628-629` | OK en el "dónde". No pasó al plan la lista de componentes globales ni "cancelar no es `ConfirmDialog`" (va en la lista de la sección 8) |
| 9. Atajos del POS | `tasks.md:630`, §11.1 | OK. La variable en `pos-page-content.tsx` se llama `cashMovementDialogType`, no `movementDialogType` (hallazgo 8) |
| 10. Ticket ya hecho | §4.8 `:911`; `tasks.md:633`, prueba 8 | OK |
| 11. Sin `list-pending-supplier-payments` | §4.8 `:909`, §7 `:1236`; `tasks.md:625` | OK |
| 12. Tests y prueba manual | `tasks.md:635-649`; §9 `:1338`; §9.1 `:1361` | OK la lista. La prueba manual arrastra un error del propio informe 4 (hallazgo 4) |
| 13. Nombres | §4.8 `:899`; `tasks.md:622-625` | OK |
| P1 a P4 | §4.8 y "Decisiones" `:1422-1425`; `tasks.md:619` | OK, con las opciones recomendadas |

**Lo que el escritor agregó o cambió sin venir del informe 4** (todo correcto, nada que revertir):
- `tasks.md:617`: "Avisar a Horacio: `pos-page-content.tsx`". Coherente con §11.1.
- `tasks.md:640`: la prueba manual pasa de `lo-de-mauri` a la tienda `test` de Arturo, con `CASH_REGISTERS_RELEASED = true` solo en la copia local y sin commitear. Coincide con lo que pidió el coordinador. Funciona: `isCashRegistersAvailable` lee la constante en servidor y cliente.
- §6.1, §6.3 y §7: textos nuevos coherentes con §4.8 (la fila de §7 se partió en dos: bien).
- "Cambios por revisión 4" (`spec.md:1581-1599`) y la fila nueva de `HANDOFF.md:197`: correctas.

## 3. Hallazgos

### 1. (importante) Etapa 19: con un turno `CONFLICT` en la caja, "Pagar" puede ir al turno de otro cajero, y el plan no dice que el turno abierto de la caja es solo `OPEN`
- **Dónde:**
  - `spec.md:881`, `:887`, `:894` y `tasks.md:624` (`getOpenCashShiftIdOfRegisterData`, sin estado);
  - `features/cash-registers/constants/cash-registers.constants.ts:160-162` (`STILL_OPEN_CASH_SHIFT_WHERE`, nuevo de la 19);
  - `features/cash-registers/data/archive-cash-register.data.ts:31` (ya lo usa para "turno abierto en la caja");
  - `features/cash-registers/actions/get-cash-shift-for-close.action.ts:40` y `data/get-cash-shift-summary.data.ts:45-50` (el cierre desde la pantalla lee un `CONFLICT` sin cerrar, con los pendientes de su caja, `:72-76`);
  - `components/pos/close-step-checklist.tsx:54-66` (donde el plan pone "Pagar").
- **Qué pasa:**
  - Desde la 19, una caja puede tener a la vez un turno `OPEN` (el que la ocupa) y un `CONFLICT` sin cerrar (una apertura sin conexión que perdió el choque; `spec.md:1040`, "no ocupa la caja"). El código de la 19 ya usa `STILL_OPEN_CASH_SHIFT_WHERE` para "turno abierto en la caja" en el archivado. Si el implementador copia ese patrón en `getOpenCashShiftIdOfRegisterData`, un `findFirst` puede devolver el `CONFLICT`: el aporte de "asignar" o el egreso de "pagar" quedan en el turno equivocado. Además, `lockCashShiftData` + "revalida `OPEN`" lo rechazaría con `SHIFT_NOT_OPEN` en forma intermitente.
  - Aunque la lectura sea `OPEN`, el supervisor que cierra un `CONFLICT` desde la pantalla de cajas (decisión (a) de Horacio) ve el paso 1 con los pendientes de esa caja (`getOpenCashShiftSummaryByIdData` los trae por `registerId`). Con `canPay={canRecordMovements}` (lo que pide el plan), "Pagar" ahí mete el egreso en el turno `OPEN` de otro cajero, sin error: el supervisor puede hacerlo por P1. El turno que está cerrando no lo registra.
  - En el POS, un turno local (abierto sin conexión, o `CONFLICT`) llega con `pendingSupplierPayments: []` (`components/pos/open-cash-shift-dialog.tsx:264`), así que ahí no aparece "Pagar". Pero la copia del dispositivo de un turno del servidor (`utils/pos-cash-shift-device-storage.ts:39`) sí trae pendientes: sin conexión, "Pagar" se ofrece y falla. No rompe datos (no hay red), pero no se puede encolar.
- **Propuesta:**
  - `spec.md` §4.8 "Lecturas nuevas": "`getOpenCashShiftIdOfRegisterData(tx, registerId)`: `status = 'OPEN'` **solamente**, nunca `STILL_OPEN_CASH_SHIFT_WHERE`. Un `CONFLICT` no ocupa la caja (4.16). Es la misma regla que `listOpenableRegistersData` (`IN_USE` = turno `OPEN`)." En "Marcar pagado", revalidar bajo el `SHARE` con `status === 'OPEN'` estricto (no `isCashShiftStillOpen`) y que `shift.registerId === registerId` del pendiente.
  - §4.8 "Dónde se ve" y §6.1: "Pagar" aparece solo en un turno del servidor (`!shift.clientReferenceId`) y, en el paso 1 del cierre, solo en el POS (`useCloseCashShiftSource().isPos`). Desde la pantalla de cajas se paga desde la tabla de pendientes, no desde el cierre de un turno ajeno o en conflicto.
  - `dbtest`: sumar "con un `CONFLICT` sin cerrar y un `OPEN` en la misma caja, pagar y asignar con aporte van al `OPEN`" y "con solo un `CONFLICT` sin cerrar, la caja es `FREE`: el aporte sube `lastClosedCash`". El `offline-shifts.dbtest.ts` de la 19 ya tiene cómo crear un `CONFLICT`.

### 2. (importante) P2: anular el egreso cuando la caja ya se archivó deja un pendiente invisible que traba la sucursal para siempre
- **Dónde:** `spec.md:871`, `:896`; `services/void-cash-movement.service.ts:51-76` (un turno cerrado se anula como supervisor, sin mirar la caja); `services/archive-cash-register.service.ts:46-56` (archivar exige sin pendientes, pero un `PAID` no cuenta); `data/list-store-cash-registers.data.ts:35` (la pantalla lista solo cajas activas); `data/get-branch-cash-blockers.data.ts:38-41` (archivar la sucursal cuenta los pendientes de **todas** sus cajas, archivadas incluidas).
- **Qué pasa:** pagar el pendiente, cerrar el turno, retirar el efectivo, archivar la caja (no hay `PENDING`: pasa), y después un supervisor anula ese egreso desde el detalle del turno cerrado. Con P2 el pendiente vuelve a `PENDING` en una caja archivada. Nadie lo puede pagar (no se abren turnos en una caja archivada). Tampoco se puede cancelar: la tabla de pendientes sale de las cajas activas. Y `getBranchCashBlockersData` lo cuenta, así que esa sucursal no se puede archivar nunca más sin SQL.
- **Propuesta:** decidirlo (pregunta P5). Recomiendo (a): si la caja del pendiente está archivada, la anulación se rechaza con un error nuevo, `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` ("La caja de este pago a proveedor está archivada. Corregilo con un movimiento contrario."). Se lee `deletedAt` de la caja con una lectura simple después de tomar el pendiente; no cambia el orden de bloqueos. Queda una carrera teórica con un archivado simultáneo, que se acepta y se anota en §8. Sumar el caso al `dbtest`.

### 3. (menor) Corregir, cancelar y pagar no dicen si exigen la bandera; la celda "sin bandera no hay pendientes" es inexacta
- **Dónde:** `spec.md:882` (solo "Asignar" exige la bandera), tabla `:905-906`, §8 `:1315` ("fuera de la bandera … los pagos a proveedor se rechazan"), §4.18 `:1099`.
- **Qué pasa:** una tienda que se saca de la lista de prueba sí puede tener pendientes (es justo el caso de §8 `:1315`). §8 dice que se rechazan, y la tabla de 4.8 dice que no existen.
- **Propuesta:** las cuatro acciones empiezan con `isCashRegistersAvailable(storeId)` → `NOT_AVAILABLE`, como `archive-cash-register.service.ts:28`. La celda pasa a decir "Sin bandera: rechaza (`NOT_AVAILABLE`); antes de sacar una tienda de la lista se resuelven (§8)". En 4.18 `:1099`: "asignar, corregir, pagar y cancelar pagos a proveedor".

### 4. (menor) El paso 7 de la prueba manual no da el resultado que dice (error heredado del informe 4)
- **Dónde:** `tasks.md:647`; `services/archive-cash-register.service.ts:46-56`.
- **Qué pasa:** el archivado mira, en este orden, turno abierto → efectivo (`lastClosedCash > 0`) → pendientes → última caja. En el paso 7 el turno del cajero sigue abierto (se cierra en el 8), así que el rechazo dice "tiene un turno abierto", no el de pendientes. Después del cierre la caja conserva efectivo, así que tampoco.
- **Propuesta:** sacar la segunda frase del paso 7 y agregar, entre el 8 y el 9: "8b. Como dueño, con el turno cerrado, 'Retirar efectivo' todo lo que quedó en la Caja principal. Con 'Quilmes' todavía pendiente, 'Archivar' esa caja se rechaza con 'Resolvé o cancelá los pagos pendientes a proveedor de esta caja'." El paso 2 dice "la lista muestra cada cambio", pero la tabla muestra el monto vigente. Cambiarlo por: "la tabla muestra $91.000 y después $90.000; el Historial de actividad tiene las dos correcciones con antes y después."

### 5. (menor) "Pagar" en la tabla de la pantalla de cajas sin `can_record_cash_movements`
- **Dónde:** `spec.md:910`, `:1212`; `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/page.tsx:73` (solo pasa `canSupervise`); `services/get-cash-actor-context.service.ts` (un supervisor no dueño no tiene `canRecordMovements` si no tiene el permiso).
- **Qué pasa:** la acción de pagar exige `can_record_cash_movements` (§4.8 `:892`, igual que 4.7). Un supervisor sin "Movimientos de caja" vería el botón y recibiría `forbidden`.
- **Propuesta:** la página pasa también `canRecordMovements={actor.canRecordMovements}` (sumarlo a `CashRegistersScreenPermissions`), y "Pagar" de la tabla exige eso y la caja `IN_USE`.

### 6. (menor) Anular un egreso vinculado no revalida la pantalla de cajas
- **Dónde:** `actions/void-cash-movement.action.ts` (no llama a `revalidatePath`).
- **Qué pasa:** con P2, anular cambia la tabla de pendientes y la línea "reservados" de la pantalla de cajas. Es la falta que fue hallazgo importante en la 14a.
- **Propuesta:** `voidCashMovementAction` llama a `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`. Es una línea y vale para toda anulación.

### 7. (menor) Desvincular el movimiento toma un `FOR UPDATE` implícito
- **Dónde:** `spec.md:629-631` ("ningún camino de caja toma `FOR UPDATE`"), `:896`; migración `20261111003049_add_cash_registers/migration.sql:259` (`cash_movements_supplier_payment_id_key`, índice único común).
- **Qué pasa:** Postgres toma `FOR UPDATE` en un `UPDATE` que cambia una columna con índice único no parcial. Poner `supplier_payment_id = null` lo hace sobre esa fila de `cash_movements`. **No hay riesgo de bloqueo cruzado**, porque ninguna clave foránea apunta a `cash_movements` (`cash_shift_adjustments.cash_movement_id` no tiene relación). Pero la frase de §4.0 deja de ser cierta, y el test de 9.1 no lo detecta (mira el texto de las consultas).
- **Propuesta:** en §4.0, después de esa frase: "Excepción implícita: desvincular el egreso de un pendiente (4.8, P2) cambia una columna con índice único, y Postgres toma `FOR UPDATE` sobre esa fila de `cash_movements`. Ninguna clave foránea apunta a `cash_movements`, así que no choca con nadie." Lo mismo en el comentario de `unlinkCashMovementSupplierPaymentData`.

### 8. (menor) Referencias corridas por la etapa 19 y tareas chicas que no pasaron a `tasks.md`
- `spec.md:887`, `:893` citan `create-cash-movement.service.ts:32-35` y `:37-38`; hoy son `:47-50` y `:52-53`.
- `pos-page-content.tsx:89`: el tipo del diálogo de movimientos se llama `cashMovementDialogType`. Las líneas `:294` (`disabled`) y `:612` (`CashMovementDialog`) siguen bien. La 19 no tocó `pos-page-content.tsx` ni `use-keyboard-shortcuts.ts` (`git log`): la tarea de los atajos sigue igual.
- El hallazgo de los atajos está en `HALLAZGOS.md:345-349`, no en `:238-244`.
- `dispatch-cash-alert.service.ts`: el comentario "sin emisor" está en `:52` y la lista de eventos que no avisan, en `:174-175`. El texto actual del aviso está en `messages/es.json:4749` y `en.json:4745`.
- No figuran en `tasks.md`:
  - actualizar las cuatro filas de pagos a proveedor del JSDoc de `cash-locks.data.ts:45-49`, para que digan lo mismo que `spec.md:672-676` (lectura del modo, lectura del turno, pendiente en "anular");
  - los comentarios de `cash-registers.constants.ts:36-41` y `dispatch-cash-alert.service.ts:52`;
  - `HANDOFF.md:124`, que además ya está viejo para `OFFLINE_OPEN_CONFLICT`.
  - Todo va en la lista de la sección 8.
- "Avisar a Arturo" en `tasks.md:617`, cuando la etapa la hace Arturo (`HANDOFF.md:197`): no molesta. Lo que importa es "Avisar a Horacio", y está.

## 4. Deriva por las etapas 17, 18 y 19

**Etapa 19 (turnos sin conexión):**
- Estado nuevo en uso: `CONFLICT`, con `closedAt` para distinguir sin cerrar y cerrado (`spec.md:1814`). Lo que afecta a la 16 está en el hallazgo 1. No hay migración nueva: `CONFLICT` ya estaba en el enum (`prisma/schema.prisma:2274-2280`).
- **Pagar o asignar durante una sincronización:** la cola sube operaciones `open`/`close`/`movement` por acciones propias que toman el mismo orden de 4.0 (`spec.md:1815`); pagar y asignar no se encolan. No hay ciclo nuevo: el movimiento sin conexión es tienda → turno `SHARE` → insert, igual que en línea.
- **Bloqueos:** `cash-locks.data.ts` no cambió (`spec.md:1815`); `withConflictClosedAtData` es una lectura simple bajo el bloqueo que ya se tiene.
- **Anular:** `voidCashMovementService` ya trata un `CONFLICT` sin cerrar como abierto y uno cerrado como cerrado (`:59-71`). Un egreso vinculado nunca cae en un `CONFLICT` si se aplica el hallazgo 1, así que el cambio de P2 entra después de `voidCashMovementData` (`:73`) sin tocar esa lógica.
- **Bloqueo de archivado por `CONFLICT`:** ya lo hacen `cashRegisterHasOpenShiftData` y `getBranchCashBlockersData`. A la 16 no le pide nada: asignar no mira turnos para decidir si la caja sirve (usa `listOpenableRegistersData`, solo `OPEN`).
- **Riesgo aceptado, sin cambio:** si el cierre de un turno espera en la cola del dispositivo (el POS ya no lo muestra), el servidor todavía lo tiene `OPEN`. Un supervisor puede pagar o aportar en él desde la pantalla, y el conteo del cajero no lo va a incluir: sale una diferencia de cierre con aviso. Es el mismo riesgo que cualquier movimiento de supervisor en ese momento (4.16). No hace falta escribir nada.
- **`pos-page-content.tsx` y `use-keyboard-shortcuts.ts`:** sin cambios desde la etapa 12 y desde antes de cajas, respectivamente.

**Etapa 17 (balance):** lee movimientos con `voidedAt: null` (`data/balance/get-balance-movements.data.ts:24`) y no lee `supplierPaymentId` ni `CashSupplierPayment`. Un egreso anulado y desvinculado por P2 sale del balance como cualquier anulado. El aporte de asignar con la caja libre figura como "Aportar efectivo (caja libre)", y en turno, como "Aporte del dueño": es correcto, porque es un `OWNER_CONTRIBUTION`. No se rompe nada.

**Etapa 18 (gastos fuera de caja):** tabla propia (`store_expenses`), sin relación con `CashSupplierPayment`. Que un gasto pueda tener la categoría "Pago a proveedor" no cruza con los pendientes. No hay lectores nuevos de `CashSupplierPayment` además de los de la tabla 2 del informe 4 (verificado con `grep`).

## 5. Prueba manual de 9 pasos

- Se puede hacer sin SQL en la tienda `test`, con la bandera prendida en la copia local, un dueño y un cajero sin "Supervisar cajas". Con la bandera prendida en local, las casillas de permisos de cajas se ven al editar al empleado (4.18). **Precondición que conviene escribir:** el cajero tiene que ser empleado de `test` con "Operar caja" y "Movimientos de caja".
- Pasos 1, 3, 5, 6, 8 y 9: el resultado esperado coincide con lo que dejará el código.
- Paso 4: el texto del aviso usa `formatSignedCash` (`+$ 2.000,00`) y excluye al actor. Paga el cajero y lo ve el dueño: bien.
- Pasos 2 y 7: hallazgo 4.
- Los `dbtest` van contra `lanzate_test` (el texto de `tasks.md` no nombra otra base; el estándar lo exige).

## 6. Preguntas para el usuario

**P5. Si se anula el egreso de un pago a proveedor y la caja ya se archivó, ¿qué pasa?** (hallazgo 2)
- (a) No se deja anular: "La caja está archivada; corregilo con un movimiento contrario".
- (b) Se anula y el pendiente queda cancelado automáticamente, con el motivo "La caja se archivó".
- (c) Se anula, el pendiente vuelve a pendiente, y la pantalla de cajas pasa a mostrar también los pendientes de cajas archivadas para poder cancelarlos.
- **Recomiendo (a):** es el caso más raro, no agrega pantalla y no deja nada trabado. (b) mueve plata en los registros sin que nadie lo decida; (c) es la opción más cara.

## 7. Correcciones al plan (para `feature-plan-writer`)

- `spec.md` §4.8:
  - "Lecturas nuevas" y "Marcar pagado": `status = 'OPEN'` estricto y la comparación de caja (hallazgo 1);
  - "Dónde se ve": cuándo aparece "Pagar" (hallazgo 1);
  - "Anular": el caso de la caja archivada según P5 (hallazgo 2);
  - "Errores nuevos": `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` si P5 es (a);
  - la bandera en las cuatro acciones y la celda de la tabla (hallazgo 3);
  - las líneas citadas (hallazgo 8).
- `spec.md` §4.0 `:631`: la excepción implícita (hallazgo 7). §4.18 `:1099`: hallazgo 3. §6.1: cuándo aparece "Pagar". §6.3: "Pagar" en la tabla exige "Movimientos de caja" (hallazgo 5). §8: fila "anular el egreso de un pendiente con la caja archivada". §9 y `tasks.md` (`dbtest`): los casos `CONFLICT` del hallazgo 1 y el de P5.
- `tasks.md` etapa 16:
  - tarea del JSDoc de `cash-locks.data.ts` y de los dos comentarios (hallazgo 8);
  - `revalidatePath` en `void-cash-movement.action.ts` (hallazgo 6);
  - `page.tsx` de la pantalla de cajas (hallazgo 5);
  - pasos 2, 7 y 8b de la prueba manual (hallazgo 4);
  - la precondición del cajero de `test`.

## 8. Lista para el implementador, versión 2

Reemplaza la sección 7 del informe 4. Escrita con P1 a P4 decididos y **P5 (a)**; si P5 es otra opción, cambian solo los pasos marcados [P5].

- Hacerla en este orden: cada paso compila solo.
- Todo va bajo `features/cash-registers/`, salvo que el paso diga otra ruta.
- No se crea ninguna migración ni se escribe ningún test (los escribe `feature-tester`).
- No tocar `use-keyboard-shortcuts.ts`.

**A. Constantes, tipos y utilidades**
1. `constants/messages.ts` (modificar), en `CASH_REGISTERS_ERROR_MESSAGES`:
   - `SUPPLIER_PAYMENT_NOT_FOUND: 'errors.cashRegisters.supplierPaymentNotFound'`;
   - `SUPPLIER_PAYMENT_NOT_PENDING: 'errors.cashRegisters.supplierPaymentNotPending'`;
   - `SUPPLIER_PAYMENT_SHIFT_REQUIRED: 'errors.cashRegisters.supplierPaymentShiftRequired'`;
   - [P5] `SUPPLIER_PAYMENT_REGISTER_ARCHIVED: 'errors.cashRegisters.supplierPaymentRegisterArchived'`.

   En `CASH_REGISTERS_SUCCESS_MESSAGES`: `SUPPLIER_PAYMENT_ASSIGNED`, `SUPPLIER_PAYMENT_UPDATED`, `SUPPLIER_PAYMENT_PAID`, `SUPPLIER_PAYMENT_CANCELLED` → `'success.cashRegisters.supplierPaymentAssigned'`, `...Updated`, `...Paid`, `...Cancelled`.
2. `constants/cash-registers.constants.ts` (modificar): `export const SUPPLIER_PAYMENT_PAID_REASON = 'Pago a proveedor con plata asignada';` junto a `CLOSING_WITHDRAWAL_REASON` (`:19`). En el comentario de `:36-41`, decir que `SUPPLIER_PAYMENT_DIFFERENCE` se emite desde la etapa 16.
3. `utils/build-supplier-contribution-reason.ts` (crear): `export function buildSupplierContributionReason(supplierName: string): string` → `` `Aporte para pago a proveedor: ${supplierName}` ``.
4. `features/global/constants/activity-log.constants.ts` (modificar, zona compartida): `CASH_SUPPLIER_PAYMENT_ASSIGNED`, `CASH_SUPPLIER_PAYMENT_UPDATED`, `CASH_SUPPLIER_PAYMENT_PAID`, `CASH_SUPPLIER_PAYMENT_CANCELLED` (valor = nombre), después de `CASH_SHIFT_COUNT_CORRECTED` (`:67`).
5. `types/cash-registers.types.ts` (modificar):
   - entradas y resultados de los cuatro servicios (`AssignSupplierPaymentInput`, `UpdateSupplierPaymentInput`, `PaySupplierPaymentInput`, `CancelSupplierPaymentInput`, cada uno con `storeId`);
   - `LockedSupplierPayment` (`id`, `storeId`, `registerId`, `status: SupplierPaymentStatus`, `assignedAmount: number`, `supplierName: string`);
   - `SupplierPaymentLockTargets` (`storeId`, `registerId`, `branchId`);
   - `supplierPaymentId?: string | null` en `CreateCashMovementDataInput` (`:457-470`);
   - los cuatro eventos en `CashEvent` (`:508-518`), con `SUPPLIER_PAYMENT_PAID` llevando `shiftId`, `registerId`, `supplierPaymentId`, `movementId`, `supplierName`, `assignedAmount`, `paidAmount`;
   - `pendingSupplierPayments: CashShiftPendingSupplierPaymentRow[]` en `CashRegisterSummaryRow` (`:630-644`);
   - `canRecordMovements: boolean` en `CashRegistersScreenPermissions`;
   - las props de los componentes nuevos;
   - en `PosCashShiftDialogsContextValue` (`:1034-1046`): `supplierPaymentToPay: CashShiftPendingSupplierPaymentRow | null`, `openPaySupplierPaymentDialog(payment)`, `closePaySupplierPaymentDialog()`.
6. `features/notifications/types/notification.types.ts` (modificar, zona de Arturo): `supplierName?: string` en `CashRegisterAlertPayload` (`:86-102`).

**B. Esquemas**
7. `schemas/supplier-payment.schema.ts` (crear), con los mismos mensajes que `cash-movement.schema.ts`:
   - `assignSupplierPaymentSchema` (`registerId`, `supplierName` trim 1-120, `assignedAmount` > 0, 2 decimales, ≤ `ORDER_MAX_TOTAL`, `note` ≤ 500 opcional, `contributeNow` booleano);
   - `updateSupplierPaymentSchema` (`supplierPaymentId`, `supplierName`, `assignedAmount`, `note`);
   - `paySupplierPaymentSchema` (`supplierPaymentId`, `paidAmount` igual que `assignedAmount`, `reason` ≤ 500 opcional);
   - `cancelSupplierPaymentSchema` (`supplierPaymentId`, `reason` trim 1-500 obligatorio);
   - los esquemas de formulario de los tres diálogos.

**C. Datos** (ninguna función nueva toma bloqueos, salvo las de `cash-locks.data.ts`)
8. `data/cash-locks.data.ts` (modificar):
   - `lockSupplierPaymentData` (`:353-363`): `SELECT id, store_id, register_id, status, assigned_amount, supplier_name`, devuelve `LockedSupplierPayment` con `assignedAmount` en `number`;
   - `lockCashMovementData` (`:370-382`): suma `supplier_payment_id` → `supplierPaymentId`;
   - en el JSDoc, las filas `:45-49` copian `spec.md:672-676` (anular con pendiente; asignar con la lectura del modo; pagar con la lectura del turno abierto de la caja y el update del pago).
9. `data/cash-movement.data.ts` (modificar):
   - `createCashMovementData` (`:43`) escribe `supplierPaymentId: input.supplierPaymentId ?? null`;
   - función nueva `unlinkCashMovementSupplierPaymentData(tx, movementId)`: `update` con `supplierPaymentId: null`. Comentario: "cambia una columna con índice único: Postgres toma `FOR UPDATE` sobre esta fila; nada apunta a `cash_movements` con clave foránea, así que no choca con nadie (spec 4.0)".
10. `data/get-open-cash-shift-id-of-register.data.ts` (crear), copiando la forma de `get-open-cash-shift-id-of-user.data.ts`: `getOpenCashShiftIdOfRegisterData(tx, registerId): Promise<string | null>` con `where: { registerId, status: CashShiftStatus.OPEN }`. **No** usar `STILL_OPEN_CASH_SHIFT_WHERE`: un `CONFLICT` no ocupa la caja (4.16). Decirlo en el comentario.
11. `data/supplier-payment.data.ts` (crear):
    - `getSupplierPaymentLockTargetsData(id)` (sin `tx`, con `prisma`: `storeId`, `registerId` y `register.branchId`, o `null`);
    - `createSupplierPaymentData(tx, input)`;
    - `updateSupplierPaymentData(tx, id, { supplierName, assignedAmount, note })`;
    - `markSupplierPaymentPaidData(tx, id, { paidAmount, resolvedByUserId })` (`status: PAID`, `resolvedAt: new Date()`);
    - `cancelSupplierPaymentData(tx, id, { cancelReason, resolvedByUserId })` (`status: CANCELLED`, `resolvedAt`);
    - `reopenSupplierPaymentData(tx, id)` (`status: PENDING`, `paidAmount`, `resolvedAt` y `resolvedByUserId` en `null`);
    - [P5] `isCashRegisterArchivedData(tx, registerId): Promise<boolean>` (`deletedAt != null`).
12. `data/list-store-cash-registers.data.ts` (modificar): si `viewerIsSupervisor`, una sola consulta `cashSupplierPayment.findMany({ where: { storeId, status: 'PENDING' }, orderBy: { createdAt: 'asc' }, select: { id, registerId, supplierName, assignedAmount, note, createdAt } })`, agrupada por `registerId`, en `pendingSupplierPayments` de cada caja. Si no, `[]` en cada una.

**D. Servicios**

Cada uno:
- empieza con `if (!isCashRegistersAvailable(input.storeId)) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE)`;
- abre `prisma.$transaction(..., STOCK_TRANSACTION_OPTIONS)` con `SET LOCAL lock_timeout = '10s'`, como `contribute-register-cash.service.ts:40-46`;
- llama a `notifyCashEvent` después del commit.

13. `services/assign-supplier-payment.service.ts` (crear), en este orden:
    1. `lockStoreForCashData`.
    2. `getStoreCashSettingsData(tx, storeId)`: `DISABLED` → `DISABLED`.
    3. `lockOpenBranchForStockData(tx, branchId)`: falso → `BRANCH_ERROR_MESSAGES.NOT_FOUND`.
    4. `lockCashRegisterData(tx, registerId, input.contributeNow ? 'NO KEY UPDATE' : 'SHARE')`. Sin fila, `deletedAt`, otra tienda u otra sucursal → `REGISTER_UNAVAILABLE`.
    5. `listOpenableRegistersData(storeId, branchId, tx)`: ausente o `PLAN_BLOCKED` → `REGISTER_UNAVAILABLE`.
    6. Si `contributeNow` y la caja está `IN_USE`:
       - `getOpenCashShiftIdOfRegisterData`;
       - `lockCashShiftData(…, 'SHARE')`, que tiene que dar `status === 'OPEN'` (si no, `SHIFT_NOT_OPEN`);
       - `getCashShiftExpectedRevealedAtData`;
       - `createCashMovementData` (`INCOME`, `OWNER_CONTRIBUTION`, `reason: buildSupplierContributionReason(supplierName)`, `supplierName: null`, `recordedAfterReveal`).
    7. Si `contributeNow` y la caja está `FREE`: `recordRegisterCashBetweenShiftsData` (mismo motivo).
    8. `createSupplierPaymentData`.
    9. Después del commit: evento `SUPPLIER_PAYMENT_ASSIGNED`.
14. `services/update-supplier-payment.service.ts` (crear): tienda → `lockSupplierPaymentData`. Sin fila u otra tienda → `SUPPLIER_PAYMENT_NOT_FOUND`; no `PENDING` → `SUPPLIER_PAYMENT_NOT_PENDING`. Después, `updateSupplierPaymentData`, y el evento `SUPPLIER_PAYMENT_UPDATED` con antes (del bloqueo) y después.
15. `services/pay-supplier-payment.service.ts` (crear), en este orden:
    1. Tienda.
    2. `getOpenCashShiftIdOfRegisterData(tx, targets.registerId)`: `null` → `SUPPLIER_PAYMENT_SHIFT_REQUIRED`.
    3. `lockCashShiftData(…, 'SHARE')`: sin fila, `status !== 'OPEN'` (estricto) o `registerId` distinto → `SHIFT_NOT_OPEN`.
    4. Permiso, igual que `create-cash-movement.service.ts:47-50`: `!actor.canRecordMovements || (!isCashier && !actor.isOwner && !actor.isSupervisor)` → `FORBIDDEN`.
    5. `lockSupplierPaymentData`: sin fila u otra tienda → `NOT_FOUND`; no `PENDING` → `NOT_PENDING`.
    6. `getCashShiftExpectedRevealedAtData`.
    7. `createCashMovementData` (`EXPENSE`, `SUPPLIER_PAYMENT`, `amount: paidAmount`, `reason: input.reason?.trim() || SUPPLIER_PAYMENT_PAID_REASON`, `supplierName` del pendiente, `supplierPaymentId`, `recordedAfterReveal`).
    8. `markSupplierPaymentPaidData`.
    9. Después del commit: evento `SUPPLIER_PAYMENT_PAID`. **No** emitir `MOVEMENT_CREATED` (P4).
16. `services/cancel-supplier-payment.service.ts` (crear): igual que corregir, con `cancelSupplierPaymentData` y el evento `SUPPLIER_PAYMENT_CANCELLED` con el motivo.
17. `services/void-cash-movement.service.ts` (modificar), después de `voidCashMovementData` (`:73`), si `movement.supplierPaymentId`:
    1. `lockSupplierPaymentData`.
    2. [P5] `isCashRegisterArchivedData(tx, payment.registerId)` → `SUPPLIER_PAYMENT_REGISTER_ARCHIVED`. Va **antes** de anular: mover la llamada a `voidCashMovementData` después de este chequeo, o hacer el chequeo antes de `:73`.
    3. `reopenSupplierPaymentData`.
    4. `unlinkCashMovementSupplierPaymentData`.

    Actualizar el JSDoc (`:16-35`) con el orden nuevo.
18. `services/notify-cash-event.service.ts` (modificar): cuatro ramas con `fireLog` (`action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_*`, `entityType: ENTITY_TYPES.CASH_REGISTER`, `entityId: event.registerId`, `metadata`: proveedor y montos; al corregir, `before`/`after`; al cancelar, `reason`).
19. `services/dispatch-cash-alert.service.ts` (modificar):
    - rama `SUPPLIER_PAYMENT_PAID`: si `round2(paidAmount − assignedAmount) === 0`, nada; si no, `alertSupervisors` con `{ ...basePayload('SUPPLIER_PAYMENT_DIFFERENCE', context, shiftId), difference: paidAmount − assignedAmount, amount: paidAmount, supplierName }`;
    - `SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED` y `_CANCELLED`, junto a `MOVEMENT_VOIDED` y `REGISTER_CONTRIBUTION` (`:174-175`);
    - actualizar el comentario de `:52`.
20. `features/notifications/utils/format-cash-register-alert-message.ts` (modificar, zona de Arturo): `supplier: payload.supplierName ?? '?'` en el objeto de `:19-29`.

**E. Acciones**

Todas con `'use server'`, `actionWrapper`, `requireAuth`, Yup y `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`. Copiar la forma de `contribute-register-cash.action.ts`.

21. `actions/assign-supplier-payment.action.ts`: `getCashRegisterLockTargetsData(registerId)` (sin fila → `REGISTER_UNAVAILABLE`) y `requireStoreAccessForAction(storeId, userId, 'can_supervise_cash_registers')`.
22. `actions/update-supplier-payment.action.ts`: `getSupplierPaymentLockTargetsData` (sin fila → `SUPPLIER_PAYMENT_NOT_FOUND`) y `can_supervise_cash_registers`.
23. `actions/pay-supplier-payment.action.ts`: igual, con `can_record_cash_movements` y el actor `{ ...getCashActorContext(accessContext), userId }`, como `create-cash-movement.action.ts:32-33`.
24. `actions/cancel-supplier-payment.action.ts`: igual que corregir.
25. `actions/void-cash-movement.action.ts` (modificar): suma `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`.

**F. Textos**

En `messages/es.json` y `messages/en.json`, las mismas claves en los dos y al lado de la hermana:

26. Claves:
    - `errors.cashRegisters.supplierPaymentNotFound`, `.supplierPaymentNotPending`, `.supplierPaymentShiftRequired` y [P5] `.supplierPaymentRegisterArchived`;
    - `success.cashRegisters.supplierPayment{Assigned,Updated,Paid,Cancelled}`;
    - `activityLog.actions.CASH_SUPPLIER_PAYMENT_{ASSIGNED,UPDATED,PAID,CANCELLED}`;
    - `global.accountNotifications.types.CASH_REGISTER_ALERT.SUPPLIER_PAYMENT_DIFFERENCE` (reemplazar `es.json:4749` y `en.json:4745` por el texto de `spec.md:1007`);
    - `store.cashRegisters.supplierPayments.*` (lista, tabla, tres diálogos, "reservados");
    - `store.cashRegisters.actions.assignSupplierPayment`, `store.cashRegisters.row.assignSupplierPaymentAria` y `row.reserved`.

**G. Componentes**

En `components/supplier-payments/`, salvo que se diga otra cosa, sin ningún texto fijo. Componentes globales a usar (de `agent-os/refactor-log.md`):
- `Dialog` con `responsive="drawer-mobile"` y `DialogContent size="sm"`;
- `Button`, `CancelButton`;
- `NumberField` con `prefix="$"`, sin stepper y `max={ORDER_MAX_TOTAL}`;
- `InputField` (y `as="textarea"`), `CheckboxField`;
- `IndustrialTableShell` e `IndustrialTableRow`;
- `EmptyState size="compact"`, `formatCurrency`, `CashSupplierNameField`.

Cancelar **no** es `ConfirmDialog`: lleva un motivo obligatorio.

27. `pending-supplier-payments-list.tsx` (crear): filas "proveedor · nota" y monto; `Button size="xs" variant="outline"` "Pagar" si `canPay`; línea "reservados" si recibe `cashInRegister`.
28. `pay-supplier-payment-dialog.tsx` (crear):
    - muestra el proveedor y el monto asignado;
    - `NumberField` "Cuánto pagaste", que arranca en el asignado;
    - texto en vivo "Pagás $X más de lo asignado" o "Sobran $X en la caja", con "se avisa al dueño";
    - motivo opcional;
    - prop `nested`;
    - si la acción falla, muestra el error y no cierra.
29. `supplier-payment-form-dialog.tsx` (crear):
    - `target` asignar (con la caja) o corregir (con el pendiente);
    - campos: proveedor, monto y nota;
    - solo al asignar, `CheckboxField` "La plata entra ahora", con la aclaración según la caja esté `FREE` ("sube el efectivo de la caja") o `IN_USE` ("queda como ingreso en el turno abierto").
30. `cancel-supplier-payment-dialog.tsx` (crear): motivo obligatorio y la aclaración de "Retiro del dueño" / "Retirar efectivo".
31. `supplier-payments-table.tsx` (crear) y `SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME` en `constants/cash-registers-table.constants.ts`:
    - columnas: proveedor y nota, caja, monto, acciones;
    - acciones: corregir y cancelar siempre; "Pagar" solo si la caja está `IN_USE` y `canRecordMovements`.
32. `components/pos/pos-cash-shift-panel.tsx` (modificar): reemplazar `:109-126` por la lista, con:
    - `canPay={canRecordMovements && !shift.clientReferenceId}`;
    - `cashInRegister={shift.expected?.cash}`;
    - `onPay={openPaySupplierPaymentDialog}`.
33. `components/pos/close-step-checklist.tsx` (modificar): reemplazar `:54-66` por la lista, con `canPay={canRecordMovements && isPos && !shift.clientReferenceId}` (`isPos` sale de `useCloseCashShiftSource()`, que el componente ya llama en `:24`; así el cierre de un turno ajeno o `CONFLICT` desde la pantalla de cajas no ofrece "Pagar"). El diálogo de pagar se abre anidado (`nested`), con estado local, igual que el de movimiento (`:68-77`), y `onDone={() => void refresh()}`.
34. `context/pos-cash-shift-dialogs-context.tsx` (modificar): estado `supplierPaymentToPay`; abrirlo cierra el panel, igual que `openMovementDialog`.
35. `features/sales/components/pos-page-content.tsx` (modificar, zona del POS de Horacio):
    - tomar `supplierPaymentToPay` y `closePaySupplierPaymentDialog` del contexto de diálogos (junto a `:85-90`);
    - montar `PaySupplierPaymentDialog` junto a `CashMovementDialog` (`:612`), con `onDone={() => void refreshCashShift()}`;
    - en `:294`: `disabled: isCheckoutOpen || isOpenCashShiftDialogOpen || isCloseCashShiftDialogOpen || cashMovementDialogType !== null || supplierPaymentToPay !== null`.
36. `components/admin/cash-register-row.tsx` (modificar):
    - botón de ícono "Asignar pago a proveedor" si `canSupervise && mode !== 'DISABLED' && register.status !== 'PLAN_BLOCKED'` (junto a `:53-55`);
    - línea "reservados" en la descripción si la caja trae pendientes;
    - prop `onAssignSupplierPayment`.
37. `components/admin/cash-registers-page-content.tsx` (modificar):
    - los estados de los tres diálogos y del de pagar;
    - `SupplierPaymentsTable` debajo de la tabla de cajas de cada sucursal, solo si `canSupervise` y hay pendientes;
    - `refresh` al terminar.

    En `app/[locale]/(private)/stores/[subdomain]/operations/cash-registers/page.tsx:73`, pasar además `canRecordMovements={actor.canRecordMovements}`.

**H. Cierre**
38. `bunx tsc --noEmit` y `bunx eslint` sobre los archivos tocados.
39. En `spec.md`, "Lo que cambió al implementar", etapa 16: anotar lo que difiera. Reescribir `HANDOFF.md:124`: `SUPPLIER_PAYMENT_DIFFERENCE` se emite desde la 16 y `OFFLINE_OPEN_CONFLICT` desde la 19.

## 9. Archivos tocados

- `agent-os/specs/2026-11-10-cajas/reviews/plan-review-5.md` (este informe, nuevo).

Ningún otro archivo: ni código, ni `spec.md`, ni `tasks.md`, ni `HANDOFF.md`.
