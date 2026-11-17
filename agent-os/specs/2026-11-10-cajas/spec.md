# Cajas: apertura, cierre y arqueo. Diseño técnico

Requisitos: `planning/requirements.md` (cerrados el 2026-11-10). Etapas: `tasks.md`. Ítem de la hoja de ruta: R-16 / D2
(`agent-os/audits/launch-roadmap-2026-11.md`). Código relevado el 2026-11-10 sobre `feature/v-checkout-counter`
(v0.105.97).

---

## 1. Resumen

- Se construyen **cajas** por sucursal (con una "Caja principal" creada sola), **turnos** de una persona sobre una caja, **movimientos** de efectivo, **pagos pendientes a proveedor**, **arqueo** al cerrar (con cierre ciego y tolerancia), **ajustes posteriores** y **correcciones** de turnos cerrados, el **balance general** y los **gastos fuera de caja**.
- Cada `OrderPayment` y cada reembolso local queda vinculado (o no, a propósito) a un turno, por **todos** los caminos que hoy escriben pagos y reembolsos (sección 5.1).
- El modo de cajas es por tienda (**Sin cajas** por defecto, **Opcional**, **Obligatorio**). Con "Sin cajas" el POS y el detalle de la orden funcionan como hoy.
- No se construye: ayuda por billetes, facturación con ARCA, la función completa de proveedores, fiado, comisiones de MP en el resultado (S9), Navi sobre cajas, reportes por cajero fuera de los filtros del balance, ni el ajuste "QR de MP confirmado tarde" (P6: se saca; el QR del POS se verifica antes de crear la venta).
- Se construye **todo** el alcance, en orden, detrás de una **bandera** (4.18): hasta que el alcance completo esté probado, ninguna tienda real ve ni activa cajas. El lanzamiento del 14 al 18/12 no espera a cajas (P1 (c), sección 12).

---

## 2. Estado del código de partida

| Tema | Qué hay hoy | Dónde | Qué cambia |
|---|---|---|---|
| Cajas, turnos, movimientos | Nada | `prisma/schema.prisma` | Modelos nuevos (sección 3) |
| Venta del POS (todas las formas de pago) | `createOrderTransaction`: tienda `FOR KEY SHARE` (`:180`) → sucursales `FOR KEY SHARE` (`:197-213`) → número de venta (`:495`) → `addOrderPaymentData` (`:539`, `:602`, `:614`) | `features/sales/services/create-order-transaction.service.ts` | Resuelve el turno después de las sucursales y antes del número; pasa `cashShiftId` y `paidAt` a los pagos |
| Alta de pagos | Crea cada pago `CAPTURED` con `paidAt: new Date()` (`:60-87`, `:70`) | `features/sales/data/add-order-payment.data.ts` | Recibe `cashShiftId` y `paidAt` opcionales |
| Acción del POS | `requireStoreAccessForAction(..., 'can_create_orders')` (`:67`), no conoce `isOwner` en el servicio | `features/sales/actions/create-pos-order.action.ts` | Pasa `isOwner` y `isCashSupervisor` al servicio |
| Registrar pago (detalle) | Bloquea la orden (`:82`), valida métodos, llama a `addOrderPaymentData` (`:119`) | `features/sales/services/add-order-payment.service.ts` | Turno de quien cobra; efectivo sin turno rechazado para empleados |
| Cambiar método | Bloquea la orden (`:69`), cancela (`:101`) y crea el pago nuevo (`:109`) | `features/sales/services/change-order-payment-method.service.ts` | Hereda `cashShiftId`; regla R6; ajuste posterior si el turno está cerrado |
| Anular pago | `voidOrderPaymentData`: bloquea la orden (`:34`), rechaza `COMPLETED`/`CANCELLED` (`:53`), cancela (`:72`) | `features/sales/data/void-order-payment.data.ts`, `services/void-order-payment.service.ts` | Regla R6; ajuste posterior si el turno está cerrado |
| Reembolso local | Bloquea la orden (`:45`), crea el `OrderRefund` sin medio (`:81`, M20) | `features/sales/services/create-order-refund.service.ts` | Pide el medio: efectivo de la caja o fuera de la caja |
| Devolver la seña al cancelar | `createOrderRefundData` dentro del cancelar (`:142`) | `features/sales/services/cancel-order.service.ts` | Mismo medio que el reembolso local |
| Reembolso por MP desde Lanzate | Reserva `PENDING` (`features/marketplace/data/create-pending-mp-api-refund.data.ts:13`, llamada en `:162`), llama a MP, registra bajo el bloqueo de la orden (paso 3: adopta la fila del webhook `:232-236` o pasa la reserva a `SUCCEEDED` `:237-248`); si MP dice "ya reembolsado", pasa la reserva a `SUCCEEDED` (`:185-200`) | `features/marketplace/services/process-mp-refund.service.ts` | Ajuste posterior informativo si el pago es de un turno cerrado, por un único helper idempotente (4.11), en los tres lugares |
| Webhook y conciliación de MP | `applyMpPaymentToOrderService`: refunds y contracargos (`:137-184`), pago duplicado (`:202`), captura (`:279`). Lo llaman el webhook (`handle-mp-order-payment-webhook.service.ts:78`), la conciliación (`reconcile-order-mp-payments.service.ts:59`) y el regreso del checkout (`features/storefront/orders/services/confirm-storefront-mp-return.service.ts:45`, no se toca) | `features/sales/services/apply-mp-payment-to-order.service.ts:145`, `data/record-mp-refunds.data.ts` (paso 1 `:46-61`, paso 2 `:63-92`) | Solo el reembolso o contracargo de un pago con turno cerrado agrega un ajuste, por el mismo helper (4.11). Lo demás no cambia: nunca es de una caja |
| QR de MP en el POS | Se verifica contra MP **antes** de crear la venta y se guarda ya `CAPTURED`; el webhook no toca un pago `pos:` sin venta (`apply-mp-payment-to-order.service.ts:93-105`) | `features/marketplace/services/verify-pos-mp-payments.service.ts:49` | No cambia. El "QR confirmado tarde" no existe (hallazgo 1) y se sacó del alcance (P6). El aviso de pago huérfano (`ORPHAN_POS_PAYMENT`) sigue como está |
| Link de pago de la tienda | Crea filas MP `PENDING` sin turno | `features/storefront/orders/services/get-storefront-mp-payment-link.service.ts:113` | No cambia (no se toca la tienda pública) |
| Ventas sin conexión | La cola guarda `PosOrderInput`; reintenta y sube | `features/sales/types/offline-queue.types.ts:77`, `components/checkout-form/pos-checkout-form-content.tsx:322-345` | `PosOrderInput` suma `cashShiftId` |
| Sucursal del POS | Elige la principal cada vez | `features/sales/components/pos-branch-selector.tsx:52` | Fija con turno; sin turno recuerda la última por persona |
| Cajón "últimas órdenes" | 15 órdenes de hoy, medianoche **del servidor**, todas las sucursales; sin suma | `features/sales/data/get-last-orders-for-drawer.data.ts:6-10` | Con turno abierto, solo las ventas del turno; sin turno (y siempre en "Sin cajas"), toda la tienda como hoy, con "hoy" en hora argentina (requisitos §13.4) |
| Widget "últimas órdenes" | Últimas N de la tienda; solo se recarga si cambia la tienda | `features/sales/hooks/use-pos-last-orders.ts:12-27` | Mismo alcance que el cajón; se recarga después de cada venta (probable causa de R-11) |
| Permisos | 12 columnas booleanas en `StoreEmployee` y `StoreInvitation`; claves en `PERMISSION_LABELS`. Los diálogos recorren las claves (`edit-employee-dialog.tsx:124`, `invite-employee-dialog.tsx:42,138`); el de invitar aplica el preajuste del rol (`:73-80`) y tiene "marcar todos" (`:68-71`) | `prisma/schema.prisma:1741-1752`, `features/employees/constants/employee-permissions.constants.ts:3`, `employee-defaults.constants.ts:17` | 3 columnas nuevas en cada tabla; las casillas se ocultan con la bandera apagada |
| Baja de empleado | `removeEmployeeService` (`:57`), `leaveStoreAction` (`:32`), `deactivateStoreEmployeesByStoreData` en el cierre de tienda. Ninguno usa transacción ni bloquea la fila | `features/employees/services/employee-management.service.ts`, `actions/leave-store.action.ts`, `data/update-store-employee.data.ts:40` | Cierran el turno abierto en una transacción con la fila del empleado bloqueada (4.12) |
| Editar permisos | `editEmployeeService` → `updateStoreEmployeeData` (sin transacción) | `features/employees/services/employee-management.service.ts:32` | Si se quita "Operar caja", cierra el turno |
| Aceptar una invitación | `acceptInvitationService` → `insertStoreEmployeeData` (`:58`), que es un `upsert` por `[storeId, userId]` cuya rama `update` copia los permisos de la invitación (`insert-store-employee.data.ts:40-53`). Nadie chequea que la persona ya sea empleada activa: un empleado activo que acepta otra invitación cambia sus permisos sin pasar por `editEmployeeService` | `features/employees/services/invitation-acceptance.service.ts`, `features/employees/data/insert-store-employee.data.ts`, `features/employees/data/update-store-invitation.data.ts` | Rechaza la aceptación si ya hay una fila activa (`errors.employees.alreadyMember`, requisitos §13.4; 4.12), con un advisory por persona antes del bloqueo de la fila, y deja esa invitación `CANCELLED` |
| Navegación de la tienda | La barra que se usa es `StoreSideNav` (`layout.tsx:117`); `StoreAdminSidebar` está comentada (`layout.tsx:116`). El submenú de Operaciones (Inicio, Sucursales, Empleados, Proveedores, Pedidos) se arma en `getSubNavButtons` y se filtra por índice (`store-side-nav.tsx:91-96`: 1 sucursales, 2 empleados). En el celular, `bottom-nav/operations-actions-panel.tsx` | `features/stores/constants/store-admin-sidebar.constants.tsx:155-193`, `features/stores/components/store-side-nav.tsx` | Entrada "Cajas" filtrada por permiso y bandera |
| Inicio de la tienda | Dueño: `operations/(home)/page.tsx` (los empleados se redirigen a Sucursales, `:39-41`). Empleado: `employee-store-home.tsx` en la raíz | `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx` | Tarjeta de turnos de más de 24 h solo en el inicio del dueño; los supervisores la ven en Cajas |
| Archivar sucursal | Bloquea la sucursal `FOR UPDATE` y revisa órdenes abiertas | `features/stores/services/delete-branch.service.ts:69,78`, `transfer-main-and-delete-branch.service.ts:57,73` | Rechaza con turnos abiertos, efectivo en caja o pagos pendientes a proveedor |
| Cerrar tienda | Tienda `FOR UPDATE` (`:99`) y revisa órdenes abiertas (`:105`) | `features/stores/services/delete-store.service.ts` | Rechaza con turnos abiertos |
| Cierre automático de tienda abandonada | No bloquea por nada (`:85-104`) | `features/stores/services/force-close-abandoned-stores.service.ts` | Cierra los turnos abiertos sin conteo |
| Alta de sucursal | `createBranchData` dentro de la transacción | `features/stores/services/create-store.service.ts:101`, `create-branch.service.ts:127` | Crea la "Caja principal" en la misma transacción |
| Notificaciones | `fireNotification` reparte al dueño y a quien tenga el permiso | `features/notifications/utils/fire-notification.ts:23` | Un tipo nuevo `CASH_REGISTER_ALERT` |
| Cron diario | `/api/sales/expire-reservations` (lo llama pg_cron cada 10 min; Vercel una vez por día) | `app/api/sales/expire-reservations/route.ts` | Suma el aviso de turnos abiertos hace más de 24 h |
| Zona horaria | `DEFAULT_TIME_ZONE`, `startOfDayInTimeZone`, `endOfDayInTimeZone` | `features/global/utils/time-zone.ts:58,67` | Se usa en el cajón y el balance |
| Foto de comprobante | Tipo de subida `receipt` (bucket `receipts`) definido pero sin uso | `features/global/types/media.types.ts:86` | Lo usan los gastos fuera de caja |
| Impresión | Rutas `(print)` con `PrintPageShell` | `app/[locale]/(print)/stores/[subdomain]/orders/[orderId]/print/page.tsx` | Ruta nueva para el ticket de cierre |

### 2.1 Hallazgos del relevamiento (contradicciones con los requisitos y cosas encontradas de paso)

1. **El QR de MP del POS nunca queda `PENDING`.** Los requisitos (§1 y §7) dicen que puede pasar a `CAPTURED` después, por webhook o por la conciliación. En el código, el POS verifica el pago contra MP antes de crear la venta (`verify-pos-mp-payments.service.ts:49`) y lo guarda `CAPTURED` (`add-order-payment.data.ts:66`); el webhook ignora los pagos `pos:` sin venta (`apply-mp-payment-to-order.service.ts:93-105`). Las filas `PENDING` son solo de los links de la tienda. El ajuste "QR confirmado tarde" no tiene camino real. **Resuelto (P6): se saca**, sin tipo reservado ni camino; la fila de §7 deja de aplicar.
2. **El ejemplo de §7 tiene el signo al revés** (pregunta P7).
3. **El cajón de últimas órdenes no muestra un total del día** (S1 lo describe así): lista hasta 15 órdenes de hoy, con la medianoche del servidor y de todas las sucursales (`get-last-orders-for-drawer.data.ts:6-10`). El widget de la columna (`use-pos-last-orders.ts:12-27`) solo recarga cuando cambia la tienda, probable causa de R-11.
4. **`insertInvitationAtomicData` no copia `can_approve_batch_adjustments`** (`insert-store-invitation.data.ts:51-61`, a diferencia de `insertStoreInvitationData:85`). Bug existente, fuera de alcance; este plan suma los permisos nuevos en las dos funciones.
5. **Un pago sin conexión guarda la hora de la subida, no la de la venta** (`add-order-payment.data.ts:70`). Se corrige (T12).
6. **Enum nuevo con la base compartida** (3.6): el código desplegado falla al leer una notificación con un tipo que no conoce.
7. **La decisión 2 del punto 13** ("cuando exista el cierre de caja, se bloquean los días cerrados", `pos-point-13-later-payments.md:144`) queda reemplazada por §7 de los requisitos (ajuste posterior, solo dueño o supervisor).
8. **`StoreAdminSidebar` es código muerto** (comentada en `layout.tsx:116`) y su mapa de índices del submenú de Operaciones está desfasado (`store-admin-sidebar.tsx:205-212` cuenta "branches(0)", pero el índice 0 es "Inicio"). No se toca; la entrada "Cajas" va en `StoreSideNav` y en el panel del celular.

---

## 3. Modelo de datos

Todo es **aditivo**: tablas nuevas; columnas nuevas opcionales o con valor por defecto en `order_payments`,
`order_refunds`, `store_employees` y `store_invitations`; un valor nuevo en el enum `NotificationType`. Nada se
renombra ni se borra.

Los campos de usuario (`openedByUserId`, `createdByUserId`, etc.) **no llevan clave foránea**, igual que
`Order.createdByUserId` (`prisma/schema.prisma:1223`): así no se toca el modelo `User` y una baja de usuario nunca
borra en cascada la historia de caja.

### 3.1 Enums nuevos

```prisma
// Cash register mode per store (requirements §2)
enum CashRegisterMode {
  DISABLED // "Sin cajas": the POS works as before; every payment is "sin caja"
  OPTIONAL // a shift can be opened; without one the POS warns but sells
  REQUIRED // without an open shift only the owner sells (R5)
}

enum CashShiftStatus {
  OPEN
  CLOSED
  // An offline opening that lost against another one (stage 17, P2). It never
  // occupies the register and never counts as "the person's open shift".
  CONFLICT
}

enum CashShiftCloseKind {
  COUNTED                   // closed with a count (by its cashier, the owner or a supervisor)
  AUTO_EMPLOYEE_DEACTIVATED // the employee was removed or left the store (§10)
  AUTO_PERMISSION_REMOVED   // "Operar caja" was taken away (S8)
  AUTO_STORE_CLOSED         // the store was force-closed by the abandoned-store cron
}

enum CashMovementType {
  INCOME
  EXPENSE
}

// Fixed list (requirements §8). Which ones are valid per type, and which count
// as an expense in the "resultado", lives in features/cash-registers/constants.
enum CashMovementCategory {
  SUPPLIER_PAYMENT    // Pago a proveedor (expense)
  STORE_EXPENSE       // Gastos del local (expense)
  SALARY_ADVANCE      // Adelanto de sueldo (expense)
  OWNER_WITHDRAWAL    // Retiro del dueño (expense, not in the result)
  CLOSING_WITHDRAWAL  // Retiro de cierre (expense, only written by the close)
  OTHER_EXPENSE       // Otro (expense)
  CHANGE_FUND         // Ingreso de cambio (income)
  OWNER_CONTRIBUTION  // Aporte del dueño (income)
  SUPPLIER_REFUND     // Devolución de proveedor (income)
  OTHER_INCOME        // Otro (income)
}

// Why a closed shift got a later adjustment (requirements §7)
enum CashShiftAdjustmentKind {
  PAYMENT_METHOD_CHANGED
  PAYMENT_VOIDED
  LATE_OFFLINE_SALE
  MP_REVERSAL     // refund or chargeback through Mercado Pago
  MOVEMENT_VOIDED
  // No "late MP QR confirmation": the POS verifies the QR before the sale (P6, removed)
}

enum SupplierPaymentStatus {
  PENDING
  PAID
  CANCELLED
}

// Where a local refund's money came from (requirements §6, fixes M20)
enum RefundCashSource {
  CASH_DRAWER    // out of the refunder's open shift ("sin caja" for the owner without one)
  OUTSIDE_DRAWER // transfer or another medium outside the drawer
}
```

Y en el enum existente:

```prisma
enum NotificationType {
  // ... existing values unchanged ...
  // Cash registers: one type, the event in payload.kind (decision T8)
  CASH_REGISTER_ALERT
}
```

### 3.2 Modelos nuevos

**Montos (hallazgo 10 de la revisión 2).** Todas las columnas de dinero de las tablas nuevas van en `Decimal(14, 2)`
(hasta $999.999.999.999,99), no en `Decimal(10, 2)` como `OrderPayment.amount`: un turno no tiene cierre automático y
puede quedar abierto semanas, así que sus totales por método, el esperado, el contado, el retiro de cierre y lo que
queda en la caja pueden pasar `ORDER_MAX_TOTAL` ($99.999.999,99, el tope de **una** venta). Si un total se desbordara, el
cierre fallaría y el turno quedaría trabado (no se podría cerrar, ni pasar a "Sin cajas", ni archivar). Los límites de
Yup siguen dos reglas:
- **Conteos y montos que salen de sumas** (contado al abrir y al cerrar, declarados, retiro de cierre, corrección de
  conteo, "Retirar efectivo" y "Aportar efectivo"): `CASH_AMOUNT_MAX = 99_999_999_999.99` en
  `features/cash-registers/constants/cash-registers.constants.ts`, que entra en `Decimal(14, 2)`.
- **Montos de una sola operación cargados a mano** (movimiento, pago a proveedor asignado o pagado, gasto fuera de caja,
  tolerancia y umbral): `ORDER_MAX_TOTAL`, como hoy.

```prisma
/// Per-store cash settings. No row = defaults (DISABLED, tolerance 0, blind on,
/// no large-expense alert): read without writing, unlike getCheckoutSettingsData.
model StoreCashSettings {
  id      String @id @default(cuid())
  storeId String @unique @map("store_id")

  mode                  CashRegisterMode @default(DISABLED)
  // Difference accepted without a reason or an alert (requirements §9)
  closeTolerance        Decimal          @default(0) @map("close_tolerance") @db.Decimal(14, 2)
  blindClose            Boolean          @default(true) @map("blind_close")
  // An expense movement at or above this notifies the owner (R8); null = off
  largeExpenseThreshold Decimal?         @map("large_expense_threshold") @db.Decimal(14, 2)

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  store Store @relation(fields: [storeId], references: [id], onDelete: Cascade)

  @@map("store_cash_settings")
}

/// A physical drawer inside a branch. Never hard-deleted: archived.
model CashRegister {
  id       String  @id @default(cuid())
  storeId  String  @map("store_id")
  branchId String  @map("branch_id")
  // "Caja principal" for the one created with the branch; just a name, there
  // is no "main" flag (hallazgo 14 of review 2)
  name     String

  // Cash left inside at the last close (the expected when it closed without a
  // count), minus any "Retirar efectivo" since (Q2). The next opening shows it
  // ("En el cierre anterior quedaron $X").
  lastClosedCash Decimal   @default(0) @map("last_closed_cash") @db.Decimal(14, 2)
  // Archived (same convention as Branch.deletedAt / Store.deletedAt)
  deletedAt      DateTime? @map("deleted_at")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  store            Store                 @relation(fields: [storeId], references: [id], onDelete: Cascade)
  branch           Branch                @relation(fields: [branchId], references: [id], onDelete: Cascade)
  shifts           CashShift[]
  movements        CashMovement[]
  supplierPayments CashSupplierPayment[]

  @@index([storeId])
  @@index([branchId, deletedAt])
  @@map("cash_registers")
}

/// One person's shift on one register, from opening to closing. A closed shift
/// is never rewritten (§7): later changes go to CashShiftAdjustment and
/// CashShiftCountCorrection.
model CashShift {
  id         String          @id @default(cuid())
  storeId    String          @map("store_id")
  branchId   String          @map("branch_id")
  registerId String          @map("register_id")
  status     CashShiftStatus @default(OPEN)

  openedByUserId String   @map("opened_by_user_id")
  // Device time for an offline opening (stage 17), server time otherwise
  openedAt       DateTime @default(now()) @map("opened_at")

  // Opening: what the register said it had, what this person counted
  openingExpectedCash     Decimal @map("opening_expected_cash") @db.Decimal(14, 2)
  openingCountedCash      Decimal @map("opening_counted_cash") @db.Decimal(14, 2)
  openingDifferenceReason String? @map("opening_difference_reason") @db.Text
  // The last shift closed on this register ("pase de caja"): its cashier sees the difference
  previousShiftId         String? @map("previous_shift_id")

  // Blind close: the first count and when the expected was shown to the cashier.
  // Movements recorded after this moment are flagged recordedAfterReveal. The
  // shift detail shows the first count when it differs from the final one.
  revealedCountedCash Decimal?  @map("revealed_counted_cash") @db.Decimal(14, 2)
  expectedRevealedAt  DateTime? @map("expected_revealed_at")

  // Close, frozen as it happened
  closedAt                DateTime?           @map("closed_at")
  closedByUserId          String?             @map("closed_by_user_id")
  closeKind               CashShiftCloseKind? @map("close_kind")
  closingExpectedCash     Decimal?            @map("closing_expected_cash") @db.Decimal(14, 2)
  closingCountedCash      Decimal?            @map("closing_counted_cash") @db.Decimal(14, 2) // null: closed without a count
  closingDifference       Decimal?            @map("closing_difference") @db.Decimal(14, 2)   // counted − expected
  closingDifferenceReason String?             @map("closing_difference_reason") @db.Text
  closingWithdrawal       Decimal?            @map("closing_withdrawal") @db.Decimal(14, 2)
  leftInRegister          Decimal?            @map("left_in_register") @db.Decimal(14, 2)

  // Offline opening idempotency (stage 17)
  clientReferenceId String?   @map("client_reference_id")
  // The "open for more than 24 h" alert went out (S11): sent once per shift
  staleAlertedAt    DateTime? @map("stale_alerted_at")

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  store        Store                      @relation(fields: [storeId], references: [id], onDelete: Cascade)
  branch       Branch                     @relation(fields: [branchId], references: [id], onDelete: Cascade)
  register     CashRegister               @relation(fields: [registerId], references: [id], onDelete: Cascade)
  payments     OrderPayment[]
  refunds      OrderRefund[]
  movements    CashMovement[]
  methodTotals CashShiftMethodTotal[]
  adjustments  CashShiftAdjustment[]
  corrections  CashShiftCountCorrection[]

  @@unique([storeId, clientReferenceId])
  @@index([registerId, status])
  @@index([storeId, status])
  @@index([storeId, openedByUserId, status])
  @@index([storeId, closedAt])
  @@map("cash_shifts")
}

/// The close's per-method summary, frozen (S12). One row per method key
/// (method + customKey). Written once, in the close transaction.
model CashShiftMethodTotal {
  id          String             @id @default(cuid())
  shiftId     String             @map("shift_id")
  method      OrderPaymentMethod
  customKey   String?            @map("custom_key")
  methodLabel String?            @map("method_label")

  // MERCADOPAGO only: true for the payments confirmed against MP (mpPaymentId),
  // shown as "verificado por MP" and never declared (§5); false for an alias
  // transfer confirmed without a number (add-order-payment.data.ts:71-74).
  // One row per (method, customKey, mpVerified).
  mpVerified   Boolean  @default(false) @map("mp_verified")

  collected    Decimal  @db.Decimal(14, 2)                                  // captured payments of the shift
  refunded     Decimal  @default(0) @db.Decimal(14, 2)                      // refunds out of the shift (CASH: drawer only)
  movementsNet Decimal  @default(0) @map("movements_net") @db.Decimal(14, 2) // CASH only: incomes − expenses
  expected     Decimal  @db.Decimal(14, 2)
  declared     Decimal? @db.Decimal(14, 2) // CASH: counted; others: optional (§5); never for mpVerified rows

  shift CashShift @relation(fields: [shiftId], references: [id], onDelete: Cascade)

  @@index([shiftId])
  @@map("cash_shift_method_totals")
}

/// A later change to a closed shift (§7). One row per method touched; the rows
/// of one event share groupId (a method change writes −old and +new).
model CashShiftAdjustment {
  id          String                  @id @default(cuid())
  shiftId     String                  @map("shift_id")
  groupId     String                  @map("group_id")
  kind        CashShiftAdjustmentKind
  method      OrderPaymentMethod
  customKey   String?                 @map("custom_key")
  methodLabel String?                 @map("method_label")
  amount      Decimal                 @db.Decimal(14, 2) // signed: + raises the expected, − lowers it

  orderId        String? @map("order_id")
  orderPaymentId String? @map("order_payment_id")
  // MP_REVERSAL only: the refund it accounts for. Unique, so whichever path
  // records the refund first (webhook, processMpRefundService, the
  // "already refunded" answer) writes it and the others do nothing (4.11).
  orderRefundId  String? @unique @map("order_refund_id")
  cashMovementId String? @map("cash_movement_id")
  actorUserId    String? @map("actor_user_id") // null: Mercado Pago / the system
  reason         String? @db.Text

  createdAt DateTime @default(now()) @map("created_at")

  shift CashShift @relation(fields: [shiftId], references: [id], onDelete: Cascade)

  @@index([shiftId])
  @@index([groupId])
  @@map("cash_shift_adjustments")
}

/// A supervisor's correction of a closed shift's cash count (§7). The original
/// count stays in CashShift.closingCountedCash; the latest row is the current one.
model CashShiftCountCorrection {
  id                   String   @id @default(cuid())
  shiftId              String   @map("shift_id")
  previousCountedCash  Decimal? @map("previous_counted_cash") @db.Decimal(14, 2) // null: it closed without a count
  correctedCountedCash Decimal  @map("corrected_counted_cash") @db.Decimal(14, 2)
  reason               String   @db.Text
  correctedByUserId    String   @map("corrected_by_user_id")
  createdAt            DateTime @default(now()) @map("created_at")

  shift CashShift @relation(fields: [shiftId], references: [id], onDelete: Cascade)

  @@index([shiftId])
  @@map("cash_shift_count_corrections")
}

/// Cash in or out of the drawer that is neither a sale nor a refund (§8).
/// Never edited or deleted: voided with a reason (S3).
model CashMovement {
  id         String               @id @default(cuid())
  storeId    String               @map("store_id")
  registerId String               @map("register_id")
  // null only for a movement on a free register between shifts (4.17): an
  // OWNER_WITHDRAWAL ("Retirar efectivo", Q2) or an OWNER_CONTRIBUTION
  // ("Aportar efectivo", requirements §13.4), made by a supervisor
  shiftId    String?              @map("shift_id")
  type       CashMovementType
  category   CashMovementCategory
  amount     Decimal              @db.Decimal(14, 2) // always > 0; the type gives the sign
  reason     String               @db.Text
  // Free text for SUPPLIER_PAYMENT / SUPPLIER_REFUND, autocompleted (§8)
  supplierName      String? @map("supplier_name")
  // The pending supplier payment this expense resolved
  supplierPaymentId String? @unique @map("supplier_payment_id")

  createdByUserId     String  @map("created_by_user_id")
  // Blind close: recorded after the expected was shown (§8 "Al cerrar")
  recordedAfterReveal Boolean @default(false) @map("recorded_after_reveal")

  voidedAt       DateTime? @map("voided_at")
  voidedByUserId String?   @map("voided_by_user_id")
  voidReason     String?   @map("void_reason") @db.Text

  createdAt DateTime @default(now()) @map("created_at")

  store           Store                @relation(fields: [storeId], references: [id], onDelete: Cascade)
  register        CashRegister         @relation(fields: [registerId], references: [id], onDelete: Cascade)
  shift           CashShift?           @relation(fields: [shiftId], references: [id], onDelete: Cascade)
  supplierPayment CashSupplierPayment? @relation(fields: [supplierPaymentId], references: [id], onDelete: SetNull)

  @@index([shiftId])
  @@index([registerId, createdAt])
  @@index([storeId, createdAt])
  @@index([storeId, supplierName])
  @@map("cash_movements")
}

/// Money set aside in a register for a supplier (§8, R3). It passes from shift
/// to shift until paid or cancelled.
model CashSupplierPayment {
  id             String                @id @default(cuid())
  storeId        String                @map("store_id")
  registerId     String                @map("register_id")
  supplierName   String                @map("supplier_name")
  assignedAmount Decimal               @map("assigned_amount") @db.Decimal(14, 2)
  note           String?               @db.Text
  status         SupplierPaymentStatus @default(PENDING)

  createdByUserId  String    @map("created_by_user_id")
  resolvedAt       DateTime? @map("resolved_at")
  resolvedByUserId String?   @map("resolved_by_user_id")
  paidAmount       Decimal?  @map("paid_amount") @db.Decimal(14, 2)
  cancelReason     String?   @map("cancel_reason") @db.Text

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  store       Store         @relation(fields: [storeId], references: [id], onDelete: Cascade)
  register    CashRegister  @relation(fields: [registerId], references: [id], onDelete: Cascade)
  paidMovement CashMovement?

  @@index([registerId, status])
  @@index([storeId, status])
  @@map("cash_supplier_payments")
}

/// An expense paid outside any drawer (rent by bank transfer, R7, S5).
model StoreExpense {
  id          String               @id @default(cuid())
  storeId     String               @map("store_id")
  branchId    String?              @map("branch_id") // null: the whole store
  category    CashMovementCategory                   // expense categories except CLOSING_WITHDRAWAL
  amount      Decimal              @db.Decimal(14, 2)
  reason      String               @db.Text
  description String?              @db.Text
  receiptUrl  String?              @map("receipt_url") // media system, upload type 'receipt'
  spentAt     DateTime             @map("spent_at")    // the day it counts in (Argentina)

  createdByUserId String    @map("created_by_user_id")
  voidedAt        DateTime? @map("voided_at")
  voidedByUserId  String?   @map("voided_by_user_id")
  voidReason      String?   @map("void_reason") @db.Text

  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  store  Store   @relation(fields: [storeId], references: [id], onDelete: Cascade)
  branch Branch? @relation(fields: [branchId], references: [id], onDelete: SetNull)

  @@index([storeId, spentAt])
  @@map("store_expenses")
}
```

### 3.3 Cambios en modelos existentes

```prisma
model OrderPayment {
  // ... existing fields unchanged ...
  // The shift of whoever charged it at the counter (§5); null = "sin caja"
  // (no shift, cajas off, or it arrived only through a Mercado Pago webhook)
  cashShiftId String? @map("cash_shift_id")
  cashShift   CashShift? @relation(fields: [cashShiftId], references: [id], onDelete: SetNull)

  @@index([cashShiftId])
}

model OrderRefund {
  // ... existing fields unchanged ...
  // Local refunds only (§6): where the money came from, and the shift it came out of
  cashSource  RefundCashSource? @map("cash_source")
  cashShiftId String?           @map("cash_shift_id")
  cashShift   CashShift?        @relation(fields: [cashShiftId], references: [id], onDelete: SetNull)

  @@index([cashShiftId])
}

model StoreEmployee {
  // ... existing permissions unchanged ...
  can_operate_cash_register    Boolean @default(true)  // Operar caja (on for a new employee)
  can_record_cash_movements    Boolean @default(true)  // Movimientos de caja (R2)
  can_supervise_cash_registers Boolean @default(false) // Supervisar cajas: column default off (EMPLOYEE preset); the MANAGER preset turns it on (P5 (a))
}

model StoreInvitation {
  // same three columns, same defaults (applied when the invitation is accepted)
}

model Store  { /* relations */ cashSettings StoreCashSettings? cashRegisters CashRegister[] cashShifts CashShift[] cashMovements CashMovement[] cashSupplierPayments CashSupplierPayment[] storeExpenses StoreExpense[] }
model Branch { /* relations */ cashRegisters CashRegister[] cashShifts CashShift[] storeExpenses StoreExpense[] }
```

"Configurar cajas" y "Ver el balance" **no** son columnas: se suman a `can_manage_branches` y `can_view_reports`
(requisitos §11).

### 3.4 Índices y restricciones únicas que Prisma no expresa

Van a mano en el SQL de la migración, como `branches_one_main_per_store_idx`
(`prisma/migrations/20261007150000_branch_one_main_per_store/migration.sql`):

```sql
-- One open shift per register, and one open shift per person per store (§3)
CREATE UNIQUE INDEX "cash_shifts_one_open_per_register_idx" ON "cash_shifts"("register_id") WHERE "status" = 'OPEN';
CREATE UNIQUE INDEX "cash_shifts_one_open_per_user_idx" ON "cash_shifts"("store_id", "opened_by_user_id") WHERE "status" = 'OPEN';
-- Register names unique per branch among the active ones
CREATE UNIQUE INDEX "cash_registers_name_per_branch_idx" ON "cash_registers"("branch_id", lower("name")) WHERE "deleted_at" IS NULL;
-- Movements: amount always positive; categories per type are checked in the service
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_amount_positive" CHECK ("amount" > 0);
-- A movement without a shift is only "Retirar efectivo" or "Aportar efectivo" on a free register (4.17)
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_shift_or_between_shifts" CHECK ("shift_id" IS NOT NULL OR "category" IN ('OWNER_WITHDRAWAL', 'OWNER_CONTRIBUTION'));
```

Los servicios igual chequean antes y devuelven un error claro; el índice es la última línea de defensa.
- `cash_shifts_one_open_per_user_idx` es el único que se traduce: un `P2002` al insertar el turno es
  `CASH_SHIFT_ALREADY_OPEN`, sin mirar los campos (es la única restricción única que ese `INSERT` puede violar fuera de
  la de la caja, que ya está serializada por el bloqueo de la caja).
- El índice de nombre de `cash_registers` **no** se traduce con `isUniqueViolationOn`: con
  `@prisma/adapter-pg` los campos salen del detalle de Postgres (`unique-violation.ts:14-23`) y para un índice por
  expresión vendrían como `branch_id, lower(name::text)`, que no coincide con nada. No hace falta: crear, renombrar,
  archivar y `ensureMainCashRegisterData` chequean bajo el advisory lock de la sucursal (4.2). Si igual saliera un
  `P2002`, es un error inesperado y se deja pasar como tal.

### 3.5 `onDelete`

| Relación | `onDelete` | Por qué |
|---|---|---|
| `StoreCashSettings`, `CashRegister`, `CashShift`, `CashMovement`, `CashSupplierPayment`, `StoreExpense` → `Store` | `Cascade` | Como el resto de las tablas de la tienda. La tienda nunca se borra de verdad (`deletedAt`), pero los tests de base borran tiendas |
| `CashRegister`, `CashShift` → `Branch` | `Cascade` | Igual que `Order.branch`. La sucursal se archiva, no se borra |
| `CashShift`, `CashMovement`, `CashSupplierPayment` → `CashRegister` | `Cascade` | La caja se archiva, no se borra |
| `CashShiftMethodTotal`, `CashShiftAdjustment`, `CashShiftCountCorrection`, `CashMovement` → `CashShift` | `Cascade` | Son parte del turno (un "Retirar efectivo" o un "Aportar efectivo" no tiene turno: cuelga solo de la caja) |
| `OrderPayment.cashShift`, `OrderRefund.cashShift` | `SetNull` | Al borrar una tienda en un test, el borrado en cascada de turnos y pagos va en la misma sentencia; con `Restrict` fallaría. Un turno nunca se borra en la app |
| `CashMovement.supplierPayment` | `SetNull` | El pago pendiente se cancela, no se borra |
| `StoreExpense.branch` | `SetNull` | El gasto queda como "de toda la tienda" |

### 3.6 Migración

Una sola migración, `add_cash_registers`, generada con `npx prisma migrate dev --create-only --name add_cash_registers`
después de `npx prisma migrate status` sin sorpresas, revisada a mano y aplicada con `npx prisma migrate deploy`;
después `npx prisma generate`. Se commitea el mismo día.

Contenido esperado (y nada más):
1. `CREATE TYPE` de los enums nuevos y `ALTER TYPE "NotificationType" ADD VALUE 'CASH_REGISTER_ALERT'`.
2. `CREATE TABLE` de las nueve tablas nuevas, sus índices y claves foráneas.
3. `ALTER TABLE "order_payments" ADD COLUMN "cash_shift_id" TEXT` + índice + FK `ON DELETE SET NULL`.
4. `ALTER TABLE "order_refunds" ADD COLUMN "cash_source" "RefundCashSource", ADD COLUMN "cash_shift_id" TEXT` + índice + FK.
5. `ALTER TABLE "store_employees"` y `"store_invitations"` `ADD COLUMN ... BOOLEAN NOT NULL DEFAULT true|false` (tres por tabla; `NOT NULL` **con** valor por defecto, permitido por la regla).
6. Los índices parciales y los dos `CHECK` de 3.4, agregados a mano (el segundo admite `OWNER_WITHDRAWAL` y `OWNER_CONTRIBUTION` sin turno; la migración todavía no se aplicó, así que se escribe así de entrada).
7. Relleno: una "Caja principal" por cada sucursal activa que no tenga caja.
   ```sql
   INSERT INTO "cash_registers" ("id", "store_id", "branch_id", "name", "last_closed_cash", "created_at", "updated_at")
   SELECT gen_random_uuid()::text, b."store_id", b."id", 'Caja principal', 0, now(), now()
   FROM "branches" b
   WHERE b."deleted_at" IS NULL
     AND NOT EXISTS (SELECT 1 FROM "cash_registers" r WHERE r."branch_id" = b."id");
   ```

**Compatibilidad con el código desplegado:** el código actual no lee ninguna tabla nueva; las columnas nuevas de
`order_payments` y `order_refunds` son opcionales; las de permisos tienen valor por defecto (el código actual inserta
empleados e invitaciones sin nombrarlas y toma el valor por defecto, que es justo el de "empleado nuevo").
**Único riesgo:** Prisma del código desplegado no conoce `CASH_REGISTER_ALERT`; si lee una notificación con ese tipo,
la consulta de la campanita falla para ese usuario. Esas filas solo las crea el código nuevo, y solo en tiendas con
cajas (con la bandera, solo las de prueba de 4.18). Mientras la etapa 15 (la que crea notificaciones) no esté
desplegada, **nadie usa una tienda real para probar avisos**, y quien pruebe en local usa una tienda de prueba cuyo
dueño y supervisores no usen la app desplegada (hallazgo 6). La etapa 15 se mergea y despliega sin demora.

---

## 4. Reglas del servidor

Todo vive en una feature nueva, `features/cash-registers/` (`actions/`, `services/`, `data/`, `schemas/`, `types/`,
`constants/`, `utils/`, `components/`), salvo los cambios a archivos existentes de la sección 5.

### 4.0 Piezas comunes

**Contexto de cajas del actor** (`services/get-cash-actor-context.service.ts`): a partir de `StoreAccessContext`
devuelve `{ isOwner, canOperate, canRecordMovements, isSupervisor }`, donde `isSupervisor = isOwner ||
can_supervise_cash_registers` y el dueño tiene todo (R5).

**Ajustes de la tienda** (`data/get-store-cash-settings.data.ts`): lee `StoreCashSettings`; si no hay fila, devuelve
los valores por defecto sin escribir. Es el **único** lugar donde se lee el modo, y aplica la bandera (4.18): si
`isCashRegistersAvailable(storeId)` es falso, devuelve `mode = DISABLED` aunque la fila diga otra cosa. Así todo camino
de caja (POS, cobros, reembolsos, apertura) se comporta como "Sin cajas" en una tienda sin la bandera.

**Dónde se lee el modo (hallazgo 4 de la revisión 2).** Todo camino que **crea** algo de cajas según el modo (abrir un
turno en línea o sin conexión, "Aportar efectivo") llama a `getStoreCashSettingsData(tx, storeId)` **adentro de la
transacción, después de `lockStoreForCashData`**, nunca en la acción antes de abrirla. Así, si el dueño pasa la tienda a
"Sin cajas" (4.1, tienda `FOR UPDATE`) mientras alguien abre, una de las dos espera a la otra: o el cambio ve el turno
y rechaza (S6), o la apertura ve `DISABLED` y rechaza. Los caminos de ventas pueden leerlo antes: sin un turno abierto no
vinculan nada, y un turno abierto impide pasar a "Sin cajas".

**Esperado de efectivo de un turno** (`utils/compute-shift-expected.ts`, pura, y `data/get-shift-money-lines.data.ts`,
que trae las filas):

```
esperado_efectivo = openingCountedCash
                  + Σ OrderPayment(CAPTURED, method CASH, cashShiftId = turno).amount
                  − Σ OrderRefund(SUCCEEDED, cashSource CASH_DRAWER, cashShiftId = turno).amount
                  + Σ CashMovement(INCOME, no anulado, turno).amount
                  − Σ CashMovement(EXPENSE, no anulado, turno, categoría ≠ CLOSING_WITHDRAWAL).amount
```

El efectivo de un pago es `amount` (lo cobrado: lo entregado menos el vuelto; `validate-pos-payments.ts`). Por cada otro
método (clave `method + customKey`, con `paymentMethodKey`): esperado = cobrado − reembolsado por MP de esos pagos
(informativo). `MERCADOPAGO` se parte en dos claves: los pagos con `mpPaymentId` ("verificado por MP", nunca se
declaran) y los confirmados sin número, como una transferencia por alias (`add-order-payment.data.ts:71-74`), que se
pueden declarar como cualquier otro método manual (hallazgo 13 de la revisión).

Un "Retirar efectivo" o un "Aportar efectivo" (4.17) no tiene turno: no entra en el esperado de ninguno; baja o sube
`lastClosedCash` y el próximo turno lo ve en su "En el cierre anterior quedaron $X".

**Bloqueos** (`data/cash-locks.data.ts`, una función por fila; Prisma crudo, como `lock-branches-for-stock.data.ts`):
- `lockStoreForCashData(tx, storeId)` → `SELECT id FROM stores WHERE id = … FOR KEY SHARE` (el mismo de `create-order-transaction.service.ts:180`).
- `lockActiveCashOperatorData(tx, storeId, userId)` → `SELECT id, can_operate_cash_register FROM store_employees WHERE store_id = … AND user_id = … AND is_active FOR SHARE`. Sin fila → la persona ya no es empleada activa.
- `lockStoreEmployeeForCashData(tx, employeeId)` → `SELECT … FROM store_employees WHERE id = … FOR NO KEY UPDATE` (bajas y edición).
- `lockEmployeeAcceptanceAdvisoryData(tx, storeId, userId)` → `pg_advisory_xact_lock(hashtext('employee_accept:' || storeId || ':' || userId))` (aceptar una invitación, 4.12; hallazgo 3 de la revisión 3). Va **antes** del `SELECT` siguiente: si la persona nunca fue empleada no hay fila que bloquear, y dos invitaciones `PENDING` al mismo mail aceptadas a la vez pasarían las dos el chequeo y la segunda le pisaría los permisos a la primera con el `upsert`. Con el advisory, la segunda espera a que la primera confirme y su `SELECT` (una sentencia nueva en READ COMMITTED) ya ve la fila activa y rechaza. Clave propia y no `employee_limit:<storeId>` (`insert-store-invitation.data.ts:33`): esa serializaría la aceptación con cada invitación nueva de la tienda, y alcanza con serializar a la misma persona.
- `lockStoreEmployeeByUserForCashData(tx, storeId, userId)` → `SELECT id, is_active FROM store_employees WHERE store_id = … AND user_id = … FOR NO KEY UPDATE` (aceptar una invitación, 4.12). Sin fila → la persona nunca fue empleada (y el advisory de arriba cubre a la que llega a la vez).
- La sucursal reusa `lockOpenBranchForStockData` (`features/stores/data/lock-branches-for-stock.data.ts`): `FOR KEY SHARE` y si sigue abierta.
- `lockBranchCashRegistersAdvisoryData(tx, branchId)` → `pg_advisory_xact_lock(hashtext('cash_registers:' || branchId))`, como `insert-store-invitation.data.ts:33`.
- `lockCashRegisterData(tx, registerId, mode)`, `mode` ∈ `'NO KEY UPDATE'` (quien la escribe: abrir, cerrar, archivar, renombrar, retirar, aportar) o `'SHARE'` (quien necesita que no se archive ni se abra o cierre en el medio: asignar un pago a proveedor sin aporte).
- `lockCashShiftData(tx, shiftId, mode)`, `mode` ∈ `'NO KEY UPDATE'` (cerrar, revelar, corregir, cierre sin conteo) o `'SHARE'` (quien escribe pagos, reembolsos, movimientos o ajustes).
- `lockOpenShiftOfUserData(tx, storeId, userId)` → `SELECT … FROM cash_shifts WHERE store_id = … AND opened_by_user_id = … AND status = 'OPEN' FOR SHARE`. Si espera a un cierre, Postgres (READ COMMITTED) vuelve a evaluar el `WHERE` sobre la fila nueva: el turno ya cerrado no vuelve.
- `lockSupplierPaymentData(tx, id)` y `lockCashMovementData(tx, id)` → `FOR NO KEY UPDATE`.

**Ningún camino de caja toma `FOR UPDATE` sobre filas de cajas** (salvo la excepción implícita de más abajo) (`cash_registers`, `cash_shifts`, `cash_supplier_payments`,
`cash_movements`) **ni de `store_employees`**, como afirma el test de 9.1. La única excepción a "nada en `FOR UPDATE`" es
la **tienda** en los ajustes de 4.1 al pasar a "Sin cajas", que es lo primero que hacen. **Excepción implícita:** desvincular el egreso de un pendiente (4.8, ✅ P2) cambia una columna con índice único (`cash_movements_supplier_payment_id_key`), y Postgres toma `FOR UPDATE` sobre esa fila de `cash_movements`. Ninguna clave foránea apunta a `cash_movements`, así que no choca con nadie; el test de 9.1 no la ve (mira el texto de las consultas). Cambiar una fila sin tocar su clave es `FOR NO KEY UPDATE` (lo mismo que toma
un `UPDATE` de Prisma), y eso es lo que importa: el bloqueo que Postgres toma solo al insertar una fila con clave foránea
es `FOR KEY SHARE` sobre la fila apuntada, y `FOR KEY SHARE` choca **solo** con `FOR UPDATE`
(`agent-os/audits/sales-bajo-stock-lock-order.md`, decisión 1). Con estos modos:
- dos ventas del mismo turno no se esperan (`SHARE` con `SHARE`);
- un cierre espera a las ventas, cobros y movimientos en curso de ese turno (`NO KEY UPDATE` contra `SHARE`), y las que
  llegan después lo ven cerrado;
- insertar una fila que apunta a una caja, un turno o un pago pendiente (pago, reembolso, movimiento, ajuste, totales)
  **nunca** espera a un camino de caja.

**La regla de orden** (JSDoc de `cash-locks.data.ts`, y una línea en el de `lock-branches-for-stock.data.ts` que remite
acá). Todo camino que escribe algo de cajas toma, en este orden y **antes de cualquier `INSERT`**, los que necesite:

```
tienda (KEY SHARE; solo los ajustes de 4.1 la toman NO KEY UPDATE o FOR UPDATE, y es lo primero que hacen)
  → advisory de aceptación de la persona (solo aceptar invitación: employee_accept:<storeId>:<userId>)
  → empleado (store_employees: SHARE al abrir; NO KEY UPDATE en bajas, edición de permisos y aceptar invitación)
  → orden (FOR UPDATE; solo los caminos de ventas, como hoy)
  → sucursal (KEY SHARE)
  → advisory de cajas de la sucursal (solo crear, renombrar, archivar caja y ensureMain)
  → caja (NO KEY UPDATE | SHARE)
  → turno (NO KEY UPDATE | SHARE)
  → pago pendiente a proveedor, movimiento a anular (NO KEY UPDATE)
  → número de venta (advisory) → variantes → stock → lotes   (solo la venta, como hoy)
  → filas nuevas
```

Cada camino, con lo que toma (las claves foráneas que insertan, entre corchetes, quedan cubiertas por lo de la izquierda):

| Camino | Orden |
|---|---|
| Ajustes (4.1) | tienda `FOR UPDATE` si pasa a `DISABLED`, si no `NO KEY UPDATE` → cuenta turnos → upsert [tienda] |
| Crear caja (4.2) | tienda → sucursal → advisory → insert [tienda, sucursal] |
| Renombrar, archivar caja (4.2) | tienda → sucursal → advisory → caja `NO KEY UPDATE` |
| `ensureMainCashRegisterData` | tienda → sucursal → advisory → insert |
| Abrir (4.3) | tienda → empleado `SHARE` (no el dueño) → sucursal → caja `NO KEY UPDATE` → insert del turno [tienda, sucursal, caja] |
| Revelar (4.5) | tienda → turno `NO KEY UPDATE` |
| Cerrar (4.5) | tienda → caja `NO KEY UPDATE` → turno `NO KEY UPDATE` → totales [turno] → egreso de cierre [tienda, caja, turno] → caja |
| Cierre sin conteo (4.5) | igual que cerrar, sin el egreso; en bajas, después del empleado |
| Corregir conteo (4.6) | tienda → turno `NO KEY UPDATE` → insert [turno] |
| Movimiento (4.7) | tienda → turno `SHARE` → insert [tienda, caja, turno] |
| Anular movimiento (4.7) | tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → (egreso de un pendiente pagado) pendiente `NO KEY UPDATE` → (lectura simple de `deletedAt` de la caja del pendiente; archivada → rechazo, ✅ P5) → (turno cerrado) ajuste [turno] |
| Asignar pago a proveedor sin aporte (4.8) | tienda → (lectura del modo) → sucursal → caja `SHARE` → insert del pendiente [tienda, caja] |
| Asignar pago a proveedor con aporte (4.8) | tienda → (lectura del modo) → sucursal → caja `NO KEY UPDATE` → lee el turno abierto de la caja (lectura simple, solo `OPEN`: toda apertura espera en la caja) → con turno: turno `SHARE` → inserts [tienda, caja, turno]; sin turno: inserts [tienda, caja] → caja (`lastClosedCash += monto`) |
| Corregir, cancelar pago a proveedor (4.8) | tienda → pago `NO KEY UPDATE` |
| Pagar pago a proveedor (4.8) | tienda → (lectura del turno abierto de la caja, solo `OPEN`) → turno `SHARE` → pago `NO KEY UPDATE` → egreso [tienda, caja, turno, pago] → update del pago |
| Retirar efectivo (4.17) | tienda → caja `NO KEY UPDATE` → egreso [tienda, caja] → caja |
| Aportar efectivo (4.17) | tienda → sucursal `KEY SHARE` → caja `NO KEY UPDATE` → ingreso [tienda, caja] → caja |
| Gasto fuera de caja (4.15) | tienda → sucursal `KEY SHARE` (`lockOpenBranchForStockData`, solo si viene `branchId`) → insert [tienda, sucursal] |
| Anular gasto fuera de caja (4.15) | tienda → update del gasto (el `NO KEY UPDATE` del propio `UPDATE`) |
| Venta del POS (4.9) | tienda → sucursales (como hoy) → turno `SHARE` → número → … → pagos [orden, turno] → ajuste tardío [turno] |
| Registrar pago, cambiar método, anular pago (4.9) | orden → turno `SHARE` → pago/ajustes [orden, turno] → (cobro) stock, como hoy |
| Reembolso local, devolver seña (4.10) | orden → turno `SHARE` → reembolso [orden, turno] → (devolución al stock) como hoy |
| Ajuste `MP_REVERSAL` (4.11) | orden (ya tomada) → … → turno `SHARE` → ajuste [turno] |
| Quitar empleado, renunciar, quitar "Operar caja" (4.12) | tienda → empleado `NO KEY UPDATE` → (si tiene turno) caja → turno → cierre sin conteo → update del empleado |
| Aceptar una invitación (4.12) | tienda → advisory `employee_accept:<storeId>:<userId>` → empleado `NO KEY UPDATE` por tienda y usuario (si hay fila) → activo: rechaza y, después del `rollback`, en una sentencia aparte, la invitación pasa a `CANCELLED` si sigue `PENDING`; si no, upsert del empleado y update de la invitación, como hoy |
| Archivar sucursal (4.12) | **tienda `KEY SHARE` (nuevo)** → sucursales `FOR UPDATE` (como hoy) → … → cajas `NO KEY UPDATE` (archivarlas) |
| Cerrar tienda (4.12) | tienda `FOR UPDATE` (como hoy) → lee turnos y cajas, sin bloquear |
| Cierre automático de tienda (4.12) | primero, una transacción por turno abierto: tienda → caja → turno → cierre sin conteo; después, la transacción de hoy (tienda `FOR UPDATE`), que no toca cajas |

**Por qué no hay ciclo**, contando las claves foráneas:
1. **Bloqueos automáticos.** Los inserts piden `KEY SHARE` sobre tienda, sucursal, caja, turno, orden y pago pendiente. Sobre
   caja, turno y pago pendiente nadie toma `FOR UPDATE`, así que esos nunca esperan. Sobre tienda y sucursal sí hay
   `FOR UPDATE`:
   - la tienda: cerrar tienda (`delete-store.service.ts:99`), cierre automático (`force-close-abandoned-stores.service.ts:83`),
     "Cambiar sucursal principal" (`set-main-branch.service.ts:33`), crear sucursal (`create-branch.service.ts:62`, que
     ahora inserta la "Caja principal" de una sucursal recién creada, que nadie más ve) y los ajustes al pasar a "Sin cajas";
   - la sucursal: archivar sucursal (`lockBranchesForUpdate`) y transferir stock.

   Por eso todo camino de caja toma la tienda primero y, si inserta con `branch_id` o necesita que la sucursal no se
   archive en el medio (aportar efectivo, asignar un pendiente), la sucursal antes que la caja. Cuando llega al insert, el `KEY SHARE` ya lo tiene. Este era el ciclo del hallazgo 1
   (movimiento ↔ cierre por `register_id`; cierre ↔ cierre automático por `store_id`).
2. **Los que toman tienda o sucursal `FOR UPDATE` nunca esperan una caja ni un turno ajenos.** Cerrar tienda y los ajustes
   solo leen turnos. El cierre automático cierra los turnos **antes**, en transacciones propias, y adentro de la de hoy
   vuelve a mirar: si quedó un turno abierto (alguien abrió en el medio), esa tienda no se cierra en esta corrida y la
   próxima lo reintenta (T16). Archivar sucursal sí archiva cajas, pero ningún camino tiene una caja y pide después una
   sucursal; y como ahora toma la tienda `KEY SHARE` antes de la sucursal, tampoco se cruza con el cierre automático (que
   tiene la tienda y archiva sucursales).
3. **El turno es una hoja para las ventas.** Quien tiene un turno en `NO KEY UPDATE` (cerrar, revelar, corregir, cierre sin
   conteo) no pide después ninguna orden, sucursal, variante ni stock. Por eso un camino de ventas puede tomar el turno en
   `SHARE` después de su orden, y también después de su stock (reembolso con devolución al stock), sin ciclo.
4. **El empleado va antes que la caja en los caminos que lo toman** (abrir con `SHARE`; bajas con `NO KEY UPDATE`; aceptar
   una invitación con `NO KEY UPDATE`, que no toca cajas; su advisory lo toma solo la aceptación, entre la tienda y el empleado, y quien lo tiene no espera nada que tenga otro camino salvo la fila del empleado). Ningún camino de ventas lo toma. Es lo que cierra la carrera del hallazgo 6: la apertura relee la fila bajo `SHARE` y la baja
   la toma `NO KEY UPDATE`, que chocan.
5. **Una sola caja por transacción.** Archivar sucursal es la única que toca varias, y lo hace con la sucursal ya en
   `FOR UPDATE`. El cierre automático usa una transacción por turno. Crear, renombrar y archivar caja siguen bajo el
   advisory de la sucursal: es lo que serializa los chequeos de nombre repetido y de "última caja activa" (T21).
6. **Una baja no encuentra el turno con un bloqueo:** lo lee sin bloquear (estable, porque toda apertura de esa persona
   espera en la fila del empleado), toma caja → turno y vuelve a leer el estado. Si un supervisor lo cerró en el medio,
   no hace nada.

- Por qué la caja va antes que el turno también al cerrar: al abrir, el `INSERT` del turno nuevo choca contra el índice
  parcial con el turno que se está cerrando en la misma caja; los dos pasan primero por la caja.
- Todas estas transacciones usan `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS`. Si el bloqueo vence, el
  error es `errors.cashRegisters.busy` ("Hay una venta en curso en esta caja. Probá de nuevo en unos segundos").
- Los tests de orden con transacción falsa que anota cada consulta (estilo `approve-batch-adjustment-lock-order.test.ts`)
  cubren cada fila de la tabla, **incluidos los inserts**: el test falla si un `create` aparece antes de un bloqueo que
  la tabla pone a su izquierda (sección 9.1).

**Resolver el turno de un pago** (`services/resolve-payment-cash-shift.service.ts`), usado por la venta del POS, el
cobro posterior y los reembolsos locales:

```ts
resolvePaymentCashShift({
  tx, storeId, actorUserId, actor,          // CashActorContext
  settings,                                 // StoreCashSettings
  channel: 'POS' | 'COUNTER' | 'REFUND',
  hasCash: boolean,                         // some row is CASH (or the refund leaves the drawer)
  branchId?: string,                        // POS: the sale's branch
  offline?: { expectedShiftId: string | null },
  expectedShiftId?: string | null,          // POS online: what the screen thinks is open
}): Promise<{ shiftId: string | null; shiftStatus: 'OPEN' | 'CLOSED' | null; warnings: OfflineSaleWarning[] }>
```

| Situación | Resultado |
|---|---|
| `mode = DISABLED` (también con la bandera apagada, 4.18) | `null`. Nada más se mira |
| En línea, el actor tiene turno abierto (`lockOpenShiftOfUserData`, `SHARE`) | Ese turno. POS: si `branchId ≠ turno.branchId` → `CASH_SHIFT_OTHER_BRANCH`. Si `expectedShiftId` no coincide → `CASH_SHIFT_CHANGED` (la pantalla recarga) |
| En línea, sin turno, POS, `REQUIRED`, no es dueño | `CASH_SHIFT_REQUIRED` |
| En línea, sin turno, POS, `OPTIONAL` o dueño | `null` ("sin caja"). Si `expectedShiftId` venía con valor → `CASH_SHIFT_CHANGED` |
| En línea, sin turno, `COUNTER` con efectivo, `REQUIRED`, no es dueño | `CASH_SHIFT_REQUIRED_FOR_CASH` (P3 (b)) |
| En línea, sin turno, `COUNTER` con efectivo, `OPTIONAL` o dueño | `null` ("sin caja", igual que en el POS; P3 (b)) |
| En línea, sin turno, `COUNTER` sin efectivo | `null` |
| En línea, sin turno, `REFUND` desde la caja (`CASH_DRAWER`), no es dueño | `CASH_SHIFT_REQUIRED_FOR_CASH` en `OPTIONAL` y en `REQUIRED` (§6: "si no tiene turno, la opción aparece deshabilitada") |
| En línea, sin turno, `REFUND` desde la caja, dueño | `null` ("sin caja", T15) |
| Sin conexión, `expectedShiftId` de un turno del actor en la tienda (`lockCashShiftData`, `SHARE`) | Ese turno, abierto o cerrado, aunque sea de otra sucursal que la venta (la plata entró en ese cajón; no se rechaza ni se avisa, sección 8). Cerrado → el llamador escribe ajustes `LATE_OFFLINE_SALE` |
| Sin conexión, `expectedShiftId` desconocido o de otra persona | `null` + aviso `CASH_SHIFT_UNKNOWN` |
| Sin conexión, sin turno, `REQUIRED`, no es dueño | `null` + aviso `CASH_SHIFT_MISSING` (la mercadería ya salió; no se rechaza) |

### 4.1 Ajustes de cajas de la tienda

- **Acción:** `updateStoreCashSettingsAction` (`actions/update-store-cash-settings.action.ts`).
- **Entrada (Yup, `schemas/store-cash-settings.schema.ts`):** `storeId` string requerido; `mode` `oneOf(DISABLED, OPTIONAL, REQUIRED)`; `closeTolerance` número ≥ 0, ≤ `ORDER_MAX_TOTAL`, 2 decimales; `blindClose` booleano; `largeExpenseThreshold` número > 0 o `null`.
- **Permiso:** `can_manage_branches`.
- **Validaciones:** la bandera (4.18): con la tienda fuera de la bandera, cualquier `mode ≠ DISABLED` → `CASH_REGISTERS_NOT_AVAILABLE` (el selector no se ve, pero el servidor no confía en eso). Pasar a `DISABLED` con turnos `OPEN` en la tienda → `CASH_SETTINGS_OPEN_SHIFTS` (S6).
- **Transacción y bloqueos:** **siempre** se bloquea la tienda primero (hallazgo 18): `FOR UPDATE` si el modo pasa a `DISABLED` (mismo patrón que `delete-store.service.ts:99`; abrir turno toma la tienda `KEY SHARE`, así que una apertura en curso hace esperar al cambio, que después la ve), y `FOR NO KEY UPDATE` en cualquier otro guardado (dos guardados se ordenan entre sí sin frenar las ventas, que toman `KEY SHARE`). Así el segundo de dos primeros guardados a la vez ya ve la fila y el `upsert` no termina en `P2002`. Después cuenta turnos abiertos y hace el `upsert`.
- **Efectos:** `fireLog` (`CASH_SETTINGS_UPDATED`), `revalidatePath` de la pantalla de cajas.
- **Errores:** `errors.cashRegisters.settingsOpenShifts`, `errors.cashRegisters.notAvailable`, `errors.store.notFound` (del guard).

### 4.2 Cajas: crear, renombrar, archivar

Las tres acciones exigen la bandera (`CASH_REGISTERS_NOT_AVAILABLE`, 4.18).

**Crear** (`createCashRegisterAction`): entrada `{ storeId, branchId, name (1-60, trim) }`; permiso `can_manage_branches`.
- Transacción: tienda `KEY SHARE` → sucursal `KEY SHARE` con `lockOpenBranchForStockData` (compite con archivar, que la toma `FOR UPDATE`; cerrada → `errors.branch.notFound`) → advisory de la sucursal → cuenta las cajas activas.
- Límite por plan (`ACCOUNT_LIMITS[...].cashRegistersPerBranch`: FREE 1, PRO 5, ENTERPRISE 20). Superado → `CASH_REGISTER_LIMIT_REACHED_{FREE|PRO|EXCEEDED}`, como `create-branch.service.ts:97`.
- Nombre repetido entre las activas → `CASH_REGISTER_NAME_TAKEN`. Lo decide este chequeo, bajo el advisory; el índice parcial queda de red y su `P2002` no se traduce (3.4).

**Renombrar** (`renameCashRegisterAction`): mismo permiso. Tienda → sucursal → advisory → caja `NO KEY UPDATE` → mismo chequeo de nombre.

**Archivar** (`archiveCashRegisterAction`): mismo permiso. Tienda → sucursal → advisory → caja `NO KEY UPDATE`.
- Rechaza con turno abierto (`CASH_REGISTER_HAS_OPEN_SHIFT`), con `lastClosedCash > 0` (`CASH_REGISTER_HAS_CASH`: "Esta caja tiene $X. Retiralo con 'Retirar efectivo' antes de archivarla", 4.17) o con pagos pendientes a proveedor (`CASH_REGISTER_HAS_SUPPLIER_PAYMENTS`: "Resolvé o cancelá los pagos pendientes a proveedor de esta caja") (S7).
- Rechaza si es la última caja activa de una sucursal activa (`CASH_REGISTER_LAST`).
- Marca `deletedAt`. No hay marca de "principal" que pasar (hallazgo 14 de la revisión 2): "Caja principal" es solo el nombre de la primera caja, y T21 ya impide quedarse sin cajas.

**Caja principal al crear una sucursal:** `createCashRegisterData(tx, { ..., name: DEFAULT_MAIN_REGISTER_NAME })`
dentro de las transacciones de `createStoreService` y `createBranchService` (corre para todas las tiendas, con o sin
bandera: no se ve). Como red de seguridad, `ensureMainCashRegisterData` (idempotente: tienda → sucursal → advisory →
insert si no hay ninguna activa) corre al listar las cajas de una sucursal para abrir turno o en la pantalla de cajas,
por si alguna sucursal quedó sin caja (por ejemplo, creada por el código viejo entre la migración y el despliegue).

**Bajar de plan** (💡 de §12): las cajas que sobran se calculan al vuelo (`utils/blocked-registers-by-plan.ts`): por
sucursal, las activas ordenadas por `createdAt`; las que pasan el límite quedan "bloqueadas por el plan". No se puede
abrir un turno en ellas; un turno ya abierto se puede cerrar; el efectivo que quedó se saca con "Retirar efectivo"
(4.17) y después se pueden archivar. No hace falta columna.

**Listar** (`listStoreCashRegistersAction(storeId)`, para la pantalla de cajas): permiso de la ruta (sección 7: dueño,
`can_manage_branches` o `can_supervise_cash_registers`). Devuelve por sucursal cada caja con su estado (libre, en uso,
bloqueada por el plan), efectivo que quedó y, si está en uso, cajero y hora de apertura. Con cierre ciego, el efectivo de
una caja en uso no se devuelve a quien no es supervisor (un `can_manage_branches` que no supervisa ve solo "en uso").

### 4.3 Abrir turno

- **Acción:** `openCashShiftAction`.
- **Entrada (Yup):** `storeId`, `branchId`, `registerId` (strings requeridos); `countedCash` número ≥ 0, 2 decimales, ≤ `CASH_AMOUNT_MAX` (3.2); `differenceReason` string trim ≤ 500, requerido cuando la diferencia no es cero (se vuelve a chequear en el servidor con el esperado real); `clientReferenceId` uuid opcional (etapa 19).
- **Permiso:** `can_operate_cash_register` (el dueño siempre), chequeado por `requireStoreAccessForAction` y **otra vez adentro de la transacción** (hallazgo 6).
- **Validaciones:** `mode ≠ DISABLED` (`CASH_REGISTERS_DISABLED`; con la bandera apagada el modo efectivo es `DISABLED`), leído **adentro de la transacción, después de la tienda** (4.0, hallazgo 4 de la revisión 2), nunca en la acción; caja activa, de esa sucursal y tienda, no bloqueada por el plan (`CASH_REGISTER_UNAVAILABLE`); sucursal activa; la persona no tiene otro turno abierto en la tienda (`CASH_SHIFT_ALREADY_OPEN`; uno por persona **por tienda**, Q4); la caja está libre (`CASH_REGISTER_IN_USE`).
- **Transacción y bloqueos:** tienda `KEY SHARE` → `getStoreCashSettingsData(tx)` (`DISABLED` → `CASH_REGISTERS_DISABLED`; si el dueño pasa la tienda a "Sin cajas" en el medio, una de las dos espera a la otra en la tienda, S6) → si no es el dueño, `lockActiveCashOperatorData` (`store_employees` `FOR SHARE`): sin fila activa o con `can_operate_cash_register = false` → `errors.cashRegisters.forbidden` → sucursal `KEY SHARE` (`lockOpenBranchForStockData`; cerrada → `errors.branch.notFound`) → caja `NO KEY UPDATE` → lee `lastClosedCash` y el último turno cerrado de la caja → inserta el turno con `openingExpectedCash = lastClosedCash`, `openingCountedCash`, `previousShiftId`.
  - Dos aperturas de la misma caja: la segunda espera en la caja y después ve el turno abierto.
  - Dos aperturas de la misma persona en cajas distintas: no comparten caja; las separa el índice `cash_shifts_one_open_per_user_idx` (`P2002` en ese insert → `CASH_SHIFT_ALREADY_OPEN`, 3.4).
  - Apertura contra una baja o contra quitar "Operar caja" (§10, S8): la baja toma la fila del empleado `NO KEY UPDATE`, que choca con el `SHARE` de la apertura. Si la baja confirma primero, la apertura relee la fila y la rechaza; si la apertura confirma primero, la baja encuentra el turno y lo cierra sin conteo (4.12).
- **Diferencia de apertura:** `openingCountedCash ≠ openingExpectedCash` → motivo obligatorio (`CASH_SHIFT_OPENING_REASON_REQUIRED`).
- **Efectos:** `notifyCashEvent` (4.13): `fireLog` (`CASH_SHIFT_OPENED`); con diferencia, aviso `OPENING_DIFFERENCE` al dueño y supervisores, y al cajero del turno anterior con `fireNotificationTo` ("diferencia en el pase", visible para los dos). Hasta la etapa 15, `notifyCashEvent` solo hace el `fireLog`.
- **Respuesta:** el turno abierto con la caja y la sucursal (para fijar el POS).

**Cajas abribles** (`listOpenableRegistersAction(storeId, branchId)`): permiso `can_operate_cash_register` (o dueño).
Corre `ensureMainCashRegisterData` y devuelve las cajas activas de la sucursal: libres, en uso (deshabilitadas) y
bloqueadas por el plan (deshabilitadas con explicación), con "En el cierre anterior quedaron $X" de cada libre.

### 4.4 Ver el turno propio

- **Acción:** `getMyCashShiftAction(storeId)`. Permiso: acceso a la tienda.
- Devuelve `{ settings: { mode, blindClose }, shift | null, canOperate, isSupervisor }`. Con turno: caja, sucursal, hora de apertura, cantidad de ventas, lista de movimientos y pagos pendientes a proveedor de la caja. `mode` es el efectivo (con la bandera apagada, `DISABLED`, y el POS no muestra nada).
- **Cierre ciego (S1, S2, Q1):** aplica solo si `blindClose` y quien mira **no** es el dueño ni tiene "Supervisar cajas". Para esa persona **no** devuelve sumas: ni esperado, ni cobrado por método, ni total de movimientos; sí la cantidad de ventas y cada movimiento con su monto. El dueño y los supervisores reciben todo, también en su propio turno (Q1).
  - ✅ Decisión de Horacio (2026-11-12, etapa 10, opción (b) de `HALLAZGOS.md`): esa persona **sí** recibe `paidMethods`, la lista de métodos que no son efectivo cobrados en el turno **sin ningún monto** (método, `customKey`, etiqueta, `mpVerified`), para declarar cada uno en el paso 2 del cierre. Ni esperado, ni cobrado, ni suma por método.
- Data: `data/get-cash-shift-summary.data.ts` (consultas de lectura, sin bloqueo).

### 4.5 Cerrar turno

Dos acciones, para el cierre ciego.

**Revelar (solo cierre ciego de un cajero que no supervisa):** `revealCashShiftCloseAction({ shiftId, countedCash })`.
- Permiso: ser quien abrió el turno. Si quien lo abrió es el dueño o supervisa, no hace falta (Q1): el diálogo muestra el esperado desde el principio y la acción no se llama.
- Transacción: tienda `KEY SHARE` → turno `NO KEY UPDATE`. Si `expectedRevealedAt` es null, guarda `revealedCountedCash` y `expectedRevealedAt = now()`; si ya estaba, no lo pisa (el primer conteo queda).
- Devuelve el esperado de efectivo y la diferencia. Desde ese momento, todo movimiento nuevo del turno queda con `recordedAfterReveal = true`.

**Cerrar:** `closeCashShiftAction`.
- **Entrada (Yup):** `shiftId`; `countedCash` ≥ 0 y ≤ `CASH_AMOUNT_MAX`; `declared` array de `{ method, customKey?, amount ≥ 0 y ≤ CASH_AMOUNT_MAX }` opcional (los métodos que no son efectivo ni `MERCADOPAGO` verificado; hallazgo 13); `differenceReason` string ≤ 500 opcional; `withdrawal` ≥ 0 y ≤ `countedCash`.
- **Permisos:** quien abrió el turno, el dueño o un supervisor (§9). Si cierra otra persona, cuenta ella y ve el esperado (S2).
- **Validaciones:** turno `OPEN` (`CASH_SHIFT_NOT_OPEN`); cierre ciego (`blindClose`, quien cierra es quien abrió y no es dueño ni supervisor) sin revelar antes → `CASH_SHIFT_REVEAL_REQUIRED`; `|contado − esperado| > closeTolerance` sin motivo → `CASH_SHIFT_CLOSE_REASON_REQUIRED` (una caja exacta nunca pide nada; con tolerancia 0 cualquier diferencia pide motivo); un `declared` para `MERCADOPAGO` verificado se ignora.
- **Transacción y bloqueos:** tienda `KEY SHARE` → caja `NO KEY UPDATE` → turno `NO KEY UPDATE` (espera a las ventas, cobros y movimientos en curso de ese turno, que lo tienen en `SHARE`; las que lleguen después lo ven `CLOSED`) → calcula el esperado por método con los datos ya firmes → escribe `CashShiftMethodTotal` → actualiza el turno (`CLOSED`, `closedAt`, `closedByUserId`, `closeKind = COUNTED`, esperado, contado, diferencia, motivo, retiro, `leftInRegister = contado − retiro`) → si `withdrawal > 0`, crea el movimiento `EXPENSE / CLOSING_WITHDRAWAL` (no entra en el esperado; su `KEY SHARE` sobre tienda, caja y turno ya está tomado) → `CashRegister.lastClosedCash = leftInRegister`.
- **Efectos (después del commit):** `notifyCashEvent`: `fireLog` (`CASH_SHIFT_CLOSED`); si `|diferencia| > tolerancia`, aviso `CLOSE_DIFFERENCE`; si hubo movimientos `recordedAfterReveal`, aviso `MOVEMENTS_AFTER_REVEAL`; mail del comprobante al dueño y a los supervisores (etapa 15). La respuesta trae el id para imprimir el ticket.
- **Errores:** `errors.cashRegisters.shiftNotOpen`, `.revealRequired`, `.closeReasonRequired`, `.withdrawalExceedsCount`, `.busy`, `.forbidden`.

**Cerrar sin conteo** (`services/auto-close-cash-shift.service.ts`, sin acción propia; lo llaman los caminos de la
sección 4.12): recibe `tx`, `shiftId` y `closeKind`. Supone que el llamador ya tomó la tienda (y el empleado, en las
bajas); toma caja `NO KEY UPDATE` → turno `NO KEY UPDATE`, **vuelve a leer el estado** y, si ya no está `OPEN`, no hace
nada y lo devuelve. `closingCountedCash = null`, `closingDifference = null`, `leftInRegister = esperado`,
`lastClosedCash = esperado`. El próximo turno cuenta al abrir y la diferencia de apertura muestra cualquier faltante
(💡 de §10).

### 4.6 Corregir el conteo de un turno cerrado

- **Acción:** `correctCashShiftCountAction({ shiftId, correctedCountedCash, reason })` (`correctedCountedCash` ≥ 0 y ≤ `CASH_AMOUNT_MAX`; `reason` 1-500). Permiso: supervisor.
- **Transacción:** tienda `KEY SHARE` → turno `NO KEY UPDATE`; inserta `CashShiftCountCorrection` con el valor vigente (la última corrección o `closingCountedCash`) y el nuevo. **No** toca el turno ni `lastClosedCash` (lo que quedó en la caja ya lo contó el siguiente turno).
- **Efectos:** `notifyCashEvent`: aviso `COUNT_CORRECTED`, `fireLog`.

### 4.7 Movimientos de efectivo

**Registrar** (`createCashMovementAction`):
- **Entrada (Yup):** `shiftId`; `type`; `category` válida para el tipo (`CASH_MOVEMENT_CATEGORIES_BY_TYPE`; `CLOSING_WITHDRAWAL` nunca entra por acá); `amount` > 0; `reason` 1-500; `supplierName` 1-120 requerido para `SUPPLIER_PAYMENT` y `SUPPLIER_REFUND`.
- **Permisos:** `can_record_cash_movements` y ser el cajero del turno (o dueño o supervisor).
- **Transacción:** tienda `KEY SHARE` → turno `SHARE`; debe estar `OPEN` (`CASH_SHIFT_NOT_OPEN`). `recordedAfterReveal = expectedRevealedAt != null` (leído bajo el `SHARE`, que choca con el `NO KEY UPDATE` de revelar). Inserta el movimiento.
- **Efectos:** `notifyCashEvent`: `fireLog`; egreso con `amount ≥ largeExpenseThreshold` → aviso `LARGE_EXPENSE`.

**Anular** (`voidCashMovementAction({ movementId, reason })`) (S3):
- Transacción: tienda `KEY SHARE` → turno `SHARE` → movimiento `NO KEY UPDATE` (dos anulaciones a la vez: la segunda lo ve anulado → `CASH_MOVEMENT_ALREADY_VOIDED`).
- Turno abierto: el cajero del turno con `can_record_cash_movements` (§7), o dueño o supervisor. Marca `voidedAt`, `voidedByUserId`, `voidReason`.
- Turno cerrado: solo un supervisor. Marca el movimiento y escribe un ajuste `MOVEMENT_VOIDED` en efectivo con el signo contrario (anular un egreso sube el esperado). `notifyCashEvent`: aviso `LATE_ADJUSTMENT`.
- `CLOSING_WITHDRAWAL` no se anula (`CASH_MOVEMENT_NOT_VOIDABLE`); el retiro se corrige con una corrección de conteo. Un "Retirar efectivo" o un "Aportar efectivo" (sin turno, 4.17) tampoco: lo que salió o entró ya lo contó el turno siguiente.
- Un egreso `SUPPLIER_PAYMENT` vinculado a un pendiente pagado (4.8) se puede anular: en la misma transacción el pendiente vuelve a `PENDING` y el movimiento queda anulado y con `supplierPaymentId = null`. Orden: … → movimiento `NO KEY UPDATE` → pendiente `NO KEY UPDATE` (✅ P2, 2026-11-15, Arturo). Si la caja del pendiente está archivada, la anulación se rechaza con `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` (✅ P5, 2026-11-17, Arturo; 4.8).

**Autocompletado de proveedor:** `listCashSupplierNamesAction(storeId, query)`, permiso `can_record_cash_movements` (o
supervisor, que asigna pagos pendientes). Los nombres distintos de `CashMovement.supplierName` y
`CashSupplierPayment.supplierName` de la tienda (índice `[storeId, supplierName]`), hasta 10.

### 4.8 Pagos pendientes a proveedor (R3)

- **Decisiones de producto de esta etapa**, ✅ por Arturo: P1 a P4 el 2026-11-15 (`reviews/plan-review-4.md`) y P5 el 2026-11-17 (`reviews/plan-review-5.md`): quién marca pagado (P1), qué pasa al anular el egreso (P2), "Sin cajas" rechaza toda asignación (P3), pagar no avisa por egreso grande (P4), anular el egreso con la caja archivada se rechaza (P5). Cada una está marcada abajo.
- **Entradas y límites** (esquemas en `schemas/supplier-payment.schema.ts`, mismos mensajes que `cash-movement.schema.ts`): `supplierName` 1-120; `assignedAmount` y `paidAmount` > 0, 2 decimales, ≤ `ORDER_MAX_TOTAL` (§3.2: son montos de una sola operación, no `CASH_AMOUNT_MAX`); `note` y los motivos ≤ 500; el motivo de cancelar, 1-500 y obligatorio.
- **Lecturas nuevas** (en `data/`, sin bloqueo): `getSupplierPaymentLockTargetsData(id)` devuelve `storeId` y `registerId` del pendiente (inmutables), igual que `getCashRegisterLockTargetsData`; las acciones de corregir, pagar y cancelar la usan para saber contra qué tienda chequear el permiso y, si no hay fila, devuelven `SUPPLIER_PAYMENT_NOT_FOUND`. `getOpenCashShiftIdOfRegisterData(tx, registerId)` devuelve el turno abierto de la caja o `null`: `status = 'OPEN'` **solamente**, nunca `STILL_OPEN_CASH_SHIFT_WHERE`; un `CONFLICT` sin cerrar no ocupa la caja (4.16) y puede convivir con un `OPEN` de la misma caja. Es la misma regla que `listOpenableRegistersData` (`IN_USE` = turno `OPEN`). `isCashRegisterArchivedData(tx, registerId)` devuelve si la caja tiene `deletedAt` (lectura simple, para anular, ✅ P5). `lockSupplierPaymentData` (`cash-locks.data.ts`) pasa a devolver además `status`, `assignedAmount` y `supplierName` (nadie la usa todavía).
- **Asignar** (`assignSupplierPaymentAction({ registerId, supplierName, assignedAmount, note?, contributeNow })`): supervisor (chequeado en la acción con `requireStoreAccessForAction`, sobre la tienda de `getCashRegisterLockTargetsData`). Exige la bandera, igual que corregir, pagar y cancelar: las cuatro acciones empiezan con `isCashRegistersAvailable(storeId)` → `CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE`, como `archive-cash-register.service.ts:28` (4.18).
  - Orden: tienda `KEY SHARE` → `getStoreCashSettingsData(tx)`: `DISABLED` → `CASH_REGISTERS_ERROR_MESSAGES.DISABLED`, **con o sin aporte** → sucursal de la caja `KEY SHARE` (`lockOpenBranchForStockData`; compite con archivar la sucursal, que la toma `FOR UPDATE`; cerrada → `errors.branch.notFound`) → caja, con el modo elegido **antes** de tomarla: `NO KEY UPDATE` si `contributeNow`, si no `SHARE` (nunca se toma `SHARE` para subir después a `NO KEY UPDATE`: dos asignaciones a la vez se trabarían entre sí; compite con archivar la caja, `NO KEY UPDATE`) → de otra tienda, de otra sucursal o archivada → `CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE` → `listOpenableRegistersData(storeId, branchId, tx)` (como `contribute-register-cash.service.ts:60-63`): ausente o `PLAN_BLOCKED` → `REGISTER_UNAVAILABLE` (hallazgo 17; `IN_USE` es válido para asignar).
  - ✅ **P3 (2026-11-15, Arturo): en "Sin cajas" con la bandera prendida se rechaza toda asignación**, no solo el aporte; el botón "Asignar" tampoco aparece. Un pendiente asignado en "Sin cajas" no se podría pagar nunca (no hay turnos) y trabaría el archivado de la caja y la sucursal. Corregir y cancelar siguen funcionando.
  - **Sin aporte:** inserta el pendiente. La plata ya está en la caja.
  - **Con aporte**, por el monto asignado, con motivo generado `buildSupplierContributionReason(supplierName)` = `Aporte para pago a proveedor: <proveedor>` (`utils/build-supplier-contribution-reason.ts`; dato generado, como `CLOSING_WITHDRAWAL_REASON`):
    - **caja `IN_USE`:** `getOpenCashShiftIdOfRegisterData(tx, registerId)` (lectura simple, solo `OPEN`: toda apertura y todo cierre esperan en la caja) → turno `SHARE`, que tiene que seguir `OPEN` (si no, `SHIFT_NOT_OPEN`) → `recordedAfterReveal` con `getCashShiftExpectedRevealedAtData(tx, shiftId)` bajo el `SHARE` del turno, como `create-cash-movement.service.ts:52-53` → `createCashMovementData` (`INCOME / OWNER_CONTRIBUTION`, entra en el esperado del turno) → inserta el pendiente;
    - **caja `FREE`** (requisitos §13.4): `recordRegisterCashBetweenShiftsData` (4.17; su entrada exige `reason`, el mismo motivo generado) → inserta el pendiente. El próximo turno lo cuenta al abrir, sin diferencia.
  - Ya no existe `CASH_SHIFT_REQUIRED_FOR_CONTRIBUTION` (hallazgo 2 de la revisión 2; confirmado en `constants/messages.ts`).
  - Efectos: `notifyCashEvent({ kind: 'SUPPLIER_PAYMENT_ASSIGNED', … })` (solo historial).
- **Corregir** (S4) (`updateSupplierPaymentAction({ supplierPaymentId, supplierName, assignedAmount, note? })`): supervisor, sobre la tienda de `getSupplierPaymentLockTargetsData`. Tienda → pendiente `NO KEY UPDATE`; no `PENDING` → `SUPPLIER_PAYMENT_NOT_PENDING`. No cambia de caja ni toca un aporte ya registrado. Funciona en "Sin cajas". Efectos: `SUPPLIER_PAYMENT_UPDATED`, con los valores de antes y de después en el historial (el modelo no guarda quién corrigió).
- **Marcar pagado** (`paySupplierPaymentAction({ supplierPaymentId, paidAmount, reason? })`): `can_record_cash_movements` en la acción.
  - ✅ **P1 (2026-11-15, Arturo):** el egreso va al **turno abierto de la caja del pendiente**; lo puede marcar el cajero de ese turno, o el dueño o un supervisor: la misma regla que 4.7 (`create-cash-movement.service.ts:47-50`), chequeada otra vez adentro de la transacción. Sin turno abierto en la caja, nadie paga (`SUPPLIER_PAYMENT_SHIFT_REQUIRED`).
  - Orden: tienda → `getOpenCashShiftIdOfRegisterData(tx, registerId)` (sin turno → `SUPPLIER_PAYMENT_SHIFT_REQUIRED`) → turno `SHARE`, que se revalida estricto: `status === 'OPEN'` (no `isCashShiftStillOpen`) y `shift.registerId` igual al `registerId` del pendiente; si no, `SHIFT_NOT_OPEN` → pendiente `NO KEY UPDATE` (dos a la vez: el segundo lo ve `PAID` → `SUPPLIER_PAYMENT_NOT_PENDING`) → egreso `SUPPLIER_PAYMENT` con `supplierPaymentId` (único: segunda red), `supplierName` del pendiente, `recordedAfterReveal` con `getCashShiftExpectedRevealedAtData(tx, shiftId)` bajo el `SHARE` del turno (como en 4.7: así pagar después de "Ver diferencia" dispara `MOVEMENTS_AFTER_REVEAL`) y `reason` = el motivo escrito o, si viene vacío, `SUPPLIER_PAYMENT_PAID_REASON` (`'Pago a proveedor con plata asignada'`) → pendiente `PAID` con `paidAmount`, `resolvedAt`, `resolvedByUserId`.
  - Efectos: `notifyCashEvent({ kind: 'SUPPLIER_PAYMENT_PAID', … })`: historial y, si `paidAmount ≠ assignedAmount`, aviso `SUPPLIER_PAYMENT_DIFFERENCE` con la diferencia (4.13). ✅ **P4 (2026-11-15, Arturo): no sale `LARGE_EXPENSE`** aunque el monto supere el umbral: es un pago que el dueño o un supervisor ya asignó; solo avisa si el monto es distinto.
- **Anular el egreso de un pendiente pagado** (cambio en `voidCashMovementService`, 4.7): ✅ **P2 (2026-11-15, Arturo).** Orden: tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → pendiente `NO KEY UPDATE`. El movimiento queda anulado y con `supplierPaymentId = null` (si no, el segundo pago fallaría con `P2002`: es único); el pendiente vuelve a `PENDING` (`paidAmount`, `resolvedAt`, `resolvedByUserId` en `null`). El movimiento anulado queda en el turno y en el Historial. En un turno cerrado, además el ajuste `MOVEMENT_VOIDED` de siempre. No hay ciclo con pagar: pagar toma turno → pendiente y después **inserta** un movimiento nuevo.
  - ✅ **P5 (2026-11-17, Arturo): si la caja del pendiente está archivada, no se deja anular el egreso.** Sin eso, el pendiente volvería a `PENDING` en una caja archivada, que nadie puede pagar (no se abren turnos en una caja archivada) ni cancelar (la tabla de pendientes sale de las cajas activas), y trabaría para siempre el archivado de la sucursal (`getBranchCashBlockersData` cuenta los pendientes de todas sus cajas). Después de tomar el pendiente se lee `deletedAt` de la caja con una lectura simple (`isCashRegisterArchivedData`); si está archivada, `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` ("La caja de este pago a proveedor está archivada. Corregilo con un movimiento contrario."), **antes** de anular el movimiento. No cambia el orden de bloqueos. Queda una carrera teórica con un archivado simultáneo, que se acepta (§8).
- **Cancelar** (`cancelSupplierPaymentAction({ supplierPaymentId, reason })`, motivo 1-500): supervisor, solo `PENDING`; tienda → pendiente `NO KEY UPDATE`. Guarda `cancelReason`, `resolvedAt`, `resolvedByUserId`. Funciona en "Sin cajas". Si el dueño se lleva la plata, registra aparte un "Retiro del dueño" (§8) o usa "Retirar efectivo" si la caja está libre. Efectos: `SUPPLIER_PAYMENT_CANCELLED`.
- **Permiso y revalidación:** solo "pagar" chequea el permiso del turno adentro de la transacción; asignar, corregir y cancelar chequean `can_supervise_cash_registers` en la acción (como `contribute-register-cash.action.ts:32`). Las cuatro acciones llaman a `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')`. Los servicios abren su transacción con `prisma.$transaction(..., STOCK_TRANSACTION_OPTIONS)` y `SET LOCAL lock_timeout = '10s'`, y `notifyCashEvent` va después del commit.
- **Errores nuevos** (`constants/messages.ts`): `SUPPLIER_PAYMENT_NOT_FOUND`, `SUPPLIER_PAYMENT_NOT_PENDING`, `SUPPLIER_PAYMENT_SHIFT_REQUIRED` y `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` (✅ P5; todos en `CASH_REGISTERS_ERROR_MESSAGES`, con su clave `errors.cashRegisters.supplierPayment…` en `es.json` y `en.json`). Los códigos que este documento nombraba `CASH_REGISTERS_DISABLED`, `CASH_REGISTER_UNAVAILABLE` y `CASH_REGISTERS_NOT_AVAILABLE` son en el código `CASH_REGISTERS_ERROR_MESSAGES.DISABLED`, `.REGISTER_UNAVAILABLE` y `.NOT_AVAILABLE`.
- **Eventos e historial de actividad:** cuatro eventos nuevos en `CashEvent` (`SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED`); `notifyCashEvent` hace un `fireLog` por cada uno, con `entityType: CASH_REGISTER`, `entityId: registerId` y `metadata` (proveedor, montos; al corregir, antes y después; al cancelar, el motivo). Acciones nuevas `CASH_SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED`, `_PAID`, `_CANCELLED` en `activity-log.constants.ts` (zona compartida: avisar a Arturo) y su texto en `activityLog.actions` de `es.json` y `en.json`. No hace falta migración: `action` es texto.
- **Por modo** (con P3):

  | | Sin cajas (o bandera apagada) | Opcional | Obligatorio |
  |---|---|---|---|
  | Asignar (con o sin aporte) | Rechaza (`NOT_AVAILABLE` sin bandera, `DISABLED` con bandera) | Sí | Sí |
  | Corregir, cancelar | Con bandera, sí. Sin bandera rechaza (`NOT_AVAILABLE`); antes de sacar una tienda de la lista se resuelven (§8) | Sí | Sí |
  | Marcar pagado | Imposible (no hay turnos); sin bandera, `NOT_AVAILABLE` | Con turno abierto en la caja | Igual |

- **Listar:** sin acción propia (no se crea `list-pending-supplier-payments`: no tiene quién la use). El cajero los recibe en `getMyCashShiftAction` (los de la caja de su turno); la pantalla de cajas los recibe en `listStoreCashRegistersData`, solo si quien mira supervisa.
- **Dónde se ve** (§6.1 y §6.3): panel del POS y paso 1 del cierre (lista con "Pagar"; el diálogo de pagar es lo único de esta etapa que vive en el POS). "Pagar" aparece solo en un turno del servidor (`!shift.clientReferenceId`) y, en el paso 1 del cierre, solo en el POS (`useCloseCashShiftSource().isPos`): desde la pantalla de cajas se paga desde la tabla de pendientes, no desde el cierre de un turno ajeno o en conflicto, donde el egreso iría al turno `OPEN` de otro cajero; pantalla de cajas (botón "Asignar" en la fila de la caja, oculto en "Sin cajas" y en cajas bloqueadas por el plan; tabla de pendientes por sucursal con corregir, cancelar y, en una caja en uso y solo si quien mira tiene `can_record_cash_movements`, pagar: la página pasa `canRecordMovements` además de `canSupervise`). "De los $X en caja, $Y están reservados para …": en el panel solo si quien mira ve el esperado (con cierre ciego el cajero ve la lista sin sumas); en la pantalla de cajas, una línea en la fila de la caja.
- **Pendientes en el ticket y en el mail de cierre:** ya están hechos (etapas 12 y 15); no hay tarea de código, se verifica en la prueba manual.

### 4.9 Vincular pagos a un turno (cambios en los caminos existentes)

Ver la tabla completa en 5.1. Las reglas nuevas:

**Venta del POS (en línea y sin conexión).** Entre el bloqueo de sucursales y `getNextSaleNumberData`:
`resolvePaymentCashShift({ channel: 'POS', hasCash, branchId, expectedShiftId: orderInput.cashShiftId, offline })`.
- En `REQUIRED` el bloqueo alcanza a **toda** venta del POS de un empleado sin turno, también "Pagar después" y reservas.
- Los pagos se crean con ese `cashShiftId`.
- Sin conexión, los pagos guardan `paidAt = moment.placedAt ?? now` (el momento de la venta, no el de la subida): así "cada pago cuenta en su día" (§12).
- Si el turno resultó `CLOSED`, en la misma transacción se escribe un ajuste `LATE_OFFLINE_SALE` (+monto por método) con `groupId` por venta, y después del commit `notifyCashEvent` manda el aviso `LATE_ADJUSTMENT`.
- Los avisos `CASH_SHIFT_UNKNOWN` y `CASH_SHIFT_MISSING` se suman a `offline.warnings` del evento `CREATED` y aparecen en la tarjeta de la venta sin conexión.

**Registrar pago** (`addOrderPaymentService`), después del bloqueo de la orden: `resolvePaymentCashShift({ channel: 'COUNTER', hasCash })`.
Cubre el pedido online cobrado en el mostrador, el contra entrega, la seña y el "pagar después" (§5). Efectivo sin
turno: rechazado solo en `REQUIRED` para quien no es dueño; en `OPTIONAL` queda "sin caja" (P3 (b)).

**Cambiar método** (`changeOrderPaymentMethodService`), después de leer el pago, si `payment.cashShiftId`:
- turno `SHARE`;
- abierto: solo su cajero, el dueño o un supervisor (R6), si no `CASH_SHIFT_PAYMENT_LOCKED`;
- cerrado: solo el dueño o un supervisor (`CASH_SHIFT_CLOSED_PAYMENT_LOCKED`), con `reason` obligatorio, y se escriben dos ajustes `PAYMENT_METHOD_CHANGED` (−monto método viejo, +monto método nuevo) con el mismo `groupId`; después del commit, `notifyCashEvent` manda `LATE_ADJUSTMENT` al dueño y a los supervisores (§7: "le avisa al dueño"; hallazgo 10);
- el pago nuevo hereda `cashShiftId` y `paidAt` del viejo. Un pago "sin caja" sigue como hoy.

Esto reemplaza la decisión 2 del punto 13 (`agent-os/audits/pos-point-13-later-payments.md:144`: "cuando exista el
cierre de caja, se bloquean los días cerrados") por lo que dice §7 de los requisitos.

**Anular pago** (`voidOrderPaymentData`): igual que cambiar método, con un solo ajuste `PAYMENT_VOIDED` (−monto) y el
mismo aviso `LATE_ADJUSTMENT` si el turno está cerrado. La regla que ya existe (no se anula un pago de una orden `COMPLETED`, `void-order-payment.data.ts:53`) no cambia: en la
práctica solo se anulan pagos de señas y pedidos abiertos.

### 4.10 Reembolsos locales y devolución de la seña

- **Entrada nueva** en `createOrderRefundAction` y `cancelOrderAction` (cuando hay seña que devolver): `cashSource` `oneOf(CASH_DRAWER, OUTSIDE_DRAWER)`, requerido si `mode ≠ DISABLED`; con `DISABLED` se ignora y queda `null` (se reembolsa como hoy).
- **Servidor:** después de `lockOrderForUpdateData`, `resolvePaymentCashShift({ channel: 'REFUND', hasCash: cashSource === 'CASH_DRAWER' })`.
  - `CASH_DRAWER` con turno abierto del actor: `cashShiftId` = ese turno (la plata sale hoy, del turno actual, aunque la venta sea vieja).
  - `CASH_DRAWER` sin turno: rechazo `CASH_SHIFT_REQUIRED_FOR_CASH` para un empleado, en `OPTIONAL` y en `REQUIRED` (§6; P3 habla del cobro, no del reembolso); para el dueño queda `cashShiftId = null` ("sin caja", R5).
  - `OUTSIDE_DRAWER`: `cashShiftId = null`; figura en el balance como devolución.
- **Aviso R4:** `getRefundCashCheckAction({ orderId, amount })` devuelve solo `{ exceedsExpected: boolean }` (nunca el monto, por el cierre ciego). Permiso: el mismo que el diálogo que la usa (`can_process_refunds` para reembolsar; `can_update_orders` para cancelar con seña), sin turno → `false`. El diálogo lo muestra antes de confirmar; el servidor no bloquea.
- **Mercado Pago:** nunca toca la caja. `processMpRefundService` y el webhook no reciben `cashSource`.

### 4.11 Reembolsos y contracargos de Mercado Pago de pagos con turno

**Un solo helper, idempotente** (hallazgo 4): `recordMpReversalAdjustmentData(tx, orderRefundId)` en
`features/cash-registers/data/record-mp-reversal-adjustment.data.ts`. Lee el reembolso y su pago; si el pago no tiene
`cashShiftId`, no hace nada. Si tiene: turno `SHARE`; si está `OPEN`, no escribe nada (el cierre lo va a contar: el
resumen del turno ya resta lo reembolsado por MP de sus pagos); si está cerrado, inserta el ajuste `MP_REVERSAL` (−monto,
MP, informativo) con `orderRefundId` y `INSERT … ON CONFLICT ("order_refund_id") DO NOTHING`. Devuelve si escribió, para
que el llamador mande `LATE_ADJUSTMENT` después del commit.

Por qué alcanza con el `SHARE` del turno: si un cierre está en curso, el helper espera y después lo ve cerrado (el cierre
no contó el reembolso, que no estaba confirmado) y escribe el ajuste; si el helper llegó primero, el cierre espera y lee
el reembolso ya `SUCCEEDED` (lo cuenta) y el helper no escribió nada.

Se llama **en cada lugar donde un `OrderRefund` de MP queda `SUCCEEDED`**, siempre bajo el bloqueo de la orden que ya
tienen:

| Lugar | Archivo:línea | Qué fila |
|---|---|---|
| Paso 1 del webhook: cierra una reserva `PENDING` de Lanzate | `record-mp-refunds.data.ts:51-59` | `pending.id` |
| Paso 2 del webhook: registra lo que falta (una o más filas) | `record-mp-refunds.data.ts:72-84` (`record`) | cada fila creada (`createOrderRefundData` ya devuelve la fila; `record` la usa) |
| Paso 3 de Lanzate: la reserva pasa a `SUCCEEDED` | `process-mp-refund.service.ts:237-248` | `current.id` |
| Paso 3 de Lanzate: adopta la fila del webhook | `process-mp-refund.service.ts:232-236` | `byMpId.id` (normalmente ya tiene su ajuste: no escribe) |
| Paso 3 de Lanzate: la reserva ya estaba `SUCCEEDED` (la cerró el paso 1 del webhook) | `process-mp-refund.service.ts:237` (rama que hoy no hace nada) | `current.id` (ya tiene su ajuste: no escribe) |
| "Ya reembolsado" desde el panel de MP | `process-mp-refund.service.ts:185-200` | `refund.id`, si `updateMany` cambió una fila |

`recordMpRefundsData` suma a su resultado los turnos a los que se les escribió un ajuste (`reversalShiftIds`), y
`applyMpPaymentToOrderService` manda los avisos después del commit, como hoy con sus eventos.

Los dos llamados que normalmente no escriben se hacen igual: así no importa el orden de llegada (webhook primero por el
paso 1, webhook primero por el paso 2, Lanzate primero, "ya reembolsado"). La reserva `PENDING` que se crea en
`create-pending-mp-api-refund.data.ts:13` (`process-mp-refund.service.ts:162`) no escribe nada: todavía no salió plata.
Un pago que entró solo por webhook (link de pago, checkout) no tiene turno: nada cambia.

### 4.12 Bajas y bloqueos

| Camino | Qué se agrega | Dónde, en qué orden |
|---|---|---|
| Quitar empleado (`removeEmployeeService`) | Cierra su turno abierto con `AUTO_EMPLOYEE_DEACTIVATED`, en la misma transacción que `is_active = false` | Transacción nueva: tienda `KEY SHARE` → `lockStoreEmployeeForCashData` (`NO KEY UPDATE`) → lee sin bloquear el turno abierto de esa persona en la tienda → si hay, `autoCloseCashShift` (caja → turno → relee el estado) → `softDeleteStoreEmployeeData(tx, …)`. Aviso `SHIFT_AUTO_CLOSED` después del commit |
| Renunciar (`leaveStoreAction`) | Igual | Igual (la acción pasa a llamar a un servicio nuevo con la transacción) |
| Quitar "Operar caja" (`editEmployeeService`) (S8) | Si pasa de `true` a `false` con turno abierto: `AUTO_PERMISSION_REMOVED` | Misma transacción, mismo orden; `updateStoreEmployeeData` y `getEmployeeDiffSnapshotData` reciben `tx` opcional y el "antes" se lee bajo el bloqueo |
| Archivar sucursal (`deleteBranchService`, `transferMainAndDeleteBranchService`) | Rechaza con turnos abiertos (`BRANCH_HAS_OPEN_CASH_SHIFTS`), con cajas con efectivo (`BRANCH_HAS_CASH_IN_REGISTERS`: "Retirá el efectivo de las cajas …") o con pagos pendientes a proveedor (`BRANCH_HAS_SUPPLIER_PAYMENTS`) (S7). Al archivar, marca `deletedAt` en sus cajas | **Primero, tienda `KEY SHARE`** (nuevo; regla 4.0, punto 2), después `lockBranchesForUpdate` como hoy, el chequeo de órdenes abiertas y los de caja (lecturas simples). Abrir turno, asignar un pendiente y aportar efectivo toman la sucursal `KEY SHARE`: esperan al archivado o terminaron antes. Retirar efectivo **no** toma la sucursal: solo baja el efectivo y relee `deletedAt` bajo el bloqueo de la caja (4.17), así que si el archivado confirmó antes, el retiro ve la caja archivada y rechaza |
| Cerrar tienda (`deleteStoreService`) | Rechaza con turnos abiertos (`STORE_HAS_OPEN_CASH_SHIFTS`). **No** exige retirar el efectivo ni resolver los pagos pendientes a proveedor (Q3): los anota en el historial | Después del `FOR UPDATE` de la tienda (`:99`), lecturas simples. Devuelve `cashLeftInRegisters` (caja, sucursal, monto) y `pendingSupplierPaymentIds`, y `delete-store.action.ts:65` los suma a la `metadata` de `STORE_DELETED`, como `unresolvedBatchItems` |
| Cierre automático (`forceCloseAbandonedStoresService`) | Cierra los turnos abiertos con `AUTO_STORE_CLOSED` (no hay dueño que los cierre) y anota el efectivo que quedó como en "Cerrar tienda" | **Antes** de su transacción, una transacción por turno abierto (tienda `KEY SHARE` → caja → turno). Adentro de la de hoy (`:82`), después del `FOR UPDATE` (`:83`), si queda algún turno abierto (alguien abrió en el medio), devuelve `false` y esa tienda se reintenta en la próxima corrida. No cierra turnos con la tienda en `FOR UPDATE` (4.0, punto 2) |
| Pasar a "Sin cajas" | Rechaza con turnos abiertos (S6) | 4.1 |
| Aceptar una invitación (`acceptInvitationService`) (requisitos §13.4; hallazgo 1 de la revisión 2) | **Rechaza** si la persona ya es empleada activa de la tienda (`errors.employees.alreadyMember`: "Ya sos parte del equipo de esta tienda. Pedile al dueño que cambie tus permisos desde Empleados"). Hoy el `upsert` de `insertStoreEmployeeData` le pisaría los permisos sin pasar por `editEmployeeService`: sin historial y, si la invitación trae "Operar caja" apagado, con un turno abierto de alguien sin el permiso (contra S8). La transacción se revierte y, **después del `rollback`, en una sentencia aparte**, la invitación pasa a `CANCELLED` (hallazgo 4 de la revisión 3), como hace `declineInvitationService` (`invitation-acceptance.service.ts:118-129`): si quedara `PENDING` seguiría ocupando un lugar del límite de empleados (`insertInvitationAtomicData` cuenta activos + pendientes, `insert-store-invitation.data.ts:35-41`) y el dueño no se enteraría, porque el rechazo solo lo ve el invitado. La cancelación usa una función nueva, `cancelPendingStoreInvitationData(id)` (`update-store-invitation.data.ts`), condicionada a `PENDING` y no `cancelStoreInvitationData` (`:15`, sin condición): si la misma invitación se aceptó dos veces a la vez, la primera la dejó `ACCEPTED` y la cancelación de la segunda no tiene que pisarla. Si la cancelación falla, se registra con `console.error` y el invitado recibe igual `alreadyMember` (la invitación vence sola, como hoy). No se avisa al dueño: la invitación simplemente deja de figurar como pendiente. Una fila **inactiva** (alguien que se fue y vuelve) se reactiva como hoy. Vale para todas las tiendas, sin la bandera: es una corrección | Adentro de la transacción de hoy (`invitation-acceptance.service.ts:57`), antes del `upsert`: tienda `KEY SHARE` → `lockEmployeeAcceptanceAdvisoryData` (`employee_accept:<storeId>:<userId>`, hallazgo 3 de la revisión 3) → `lockStoreEmployeeByUserForCashData` (`NO KEY UPDATE`) → si `is_active`, rechaza. Afuera de la transacción, solo para ese error: `cancelPendingStoreInvitationData(invitation.id)` y se relanza. Contra otra aceptación de la misma persona (dos invitaciones `PENDING` al mismo mail): la segunda espera en el advisory, después ve la fila activa que dejó la primera y rechaza. Contra una baja en curso: la baja tiene la fila en `NO KEY UPDATE`, la aceptación espera, la ve inactiva y la reactiva (el turno ya lo cerró la baja). Contra una apertura: no hay apertura sin fila activa |
| Caja archivada | 4.2 | — |
| Pedir la baja de la cuenta (`features/profile/services/deletion.service.ts`) | Nada: no desactiva los empleos, así que un turno abierto queda abierto hasta que lo cierre un supervisor o el dueño (le llega el aviso de 24 h). Si quien pide la baja es el dueño, la tienda se cierra por el cierre automático, que cierra los turnos (T16) | Sección 8 |

Un empleado dado de baja con el POS abierto sigue viendo la pantalla; su próxima acción falla en
`requireStoreAccessForAction` (ya filtra `is_active`) y al recargar no tiene acceso (§10). No hay nada que agregar.

### 4.13 Avisos y comprobante

- **Enganche único:** `services/notify-cash-event.service.ts` (`notifyCashEvent(event)`), creado en la etapa 3. **Cada etapa que agrega un punto de 4.3 a 4.12 lo llama ahí mismo** con el `kind` y los datos (hallazgo 11). Hasta la etapa 15 solo hace `fireLog`; la etapa 15 le suma las notificaciones y el mail **sin volver a tocar** los servicios de ventas, MP ni empleados.
- **Tipo:** `CASH_REGISTER_ALERT` con `payload.kind` ∈ `CLOSE_DIFFERENCE`, `OPENING_DIFFERENCE`, `LATE_ADJUSTMENT`, `LARGE_EXPENSE`, `STALE_SHIFT`, `SHIFT_AUTO_CLOSED`, `COUNT_CORRECTED`, `SUPPLIER_PAYMENT_DIFFERENCE`, `MOVEMENTS_AFTER_REVEAL`, `OFFLINE_OPEN_CONFLICT`, y los datos para el texto (`shiftId`, caja, sucursal, cajero, monto).
- **`SUPPLIER_PAYMENT_DIFFERENCE`** (etapa 16): sale del evento `SUPPLIER_PAYMENT_PAID` (`dispatchCashAlertService`) solo si `round2(paidAmount − assignedAmount) ≠ 0`, a los supervisores y nunca al actor. El `payload` lleva `difference`, `amount` y `supplierName`. Texto: "Se pagó a {supplier} desde {register} ({branch}): {difference} respecto de lo asignado (se pagaron {amount}), en el turno de {cashier}." (en inglés: "{supplier} was paid from {register} ({branch}): {difference} against the assigned amount ({amount} paid), in {cashier}'s shift."). Pagar un pendiente no dispara `LARGE_EXPENSE` (✅ P4, 2026-11-15, Arturo). Los eventos `SUPPLIER_PAYMENT_ASSIGNED`, `_UPDATED` y `_CANCELLED` solo registran historial.
- **Destinatarios:** `fireNotification({ permission: 'can_supervise_cash_registers', excludeUserId: actor })` (dueño + supervisores). El cajero del turno anterior en la diferencia del pase, con `fireNotificationTo`.
- **Mail del comprobante:** `services/send-cash-shift-closed-email.service.ts` con `CashShiftClosedEmail` (`EmailLayout`), al dueño y a los supervisores activos, fire-and-forget como `removeEmployeeService`. Contenido de S12.
- **Turno abierto hace más de 24 h (S11):** `services/notify-stale-cash-shifts.service.ts` desde `/api/sales/expire-reservations` (corre cada 10 min por pg_cron). `notifyStaleCashShifts({ now, staleAfterMs })` recibe la hora y el umbral como parámetros (la ruta pasa `Date.now()` y `STALE_CASH_SHIFT_AFTER_MS = 24 h`, de `constants/`), así el `dbtest` lo prueba con un umbral corto sin cambiar `opened_at` a mano (hallazgo 12 de la revisión 2). `updateMany ... WHERE status = 'OPEN' AND opened_at < now - staleAfterMs AND stale_alerted_at IS NULL` marca y avisa una sola vez por turno. Además, la tarjeta con los turnos abiertos hace más de 24 h aparece en la
pantalla de cajas (dueño y supervisores, que son los que pueden cerrarlos) y en el inicio del dueño
(`operations/(home)/page.tsx`, que es solo del dueño). Los supervisores no tienen un inicio propio donde ponerla: la
ven en Cajas y les llega el aviso (hallazgo 7). Las dos tarjetas respetan la bandera.

### 4.14 Balance general (etapa 17)

- **Ruta:** `stores/[subdomain]/analytics/balance`. Permiso `can_view_reports`. Detrás de la bandera (4.18).
- **Filtros:** fechas (días en hora argentina con `startOfDayInTimeZone` / `endOfDayInTimeZone`), sucursal, caja, cajero.
- **Bloques:**
  - cobrado por método (`OrderPayment CAPTURED` por `paidAt`), separado en "en cajas" (`cashShiftId` no nulo), "sin caja" y "cobros online" (`cashShiftId` nulo, con `mpPaymentId` y orden `STOREFRONT`);
  - devoluciones (`OrderRefund SUCCEEDED` por `processedAt`) por medio: caja, fuera de caja, Mercado Pago, sin dato;
  - movimientos por categoría;
  - diferencias por día de cierre, sucursal, caja y cajero (diferencia al cierre, ajustes posteriores, diferencia explicada, correcciones);
  - gastos fuera de caja.
- **Chips:** "Flujo de caja" y "Resultado"; en resultado, "con costos y gastos" o "sin". Fórmula de S10 en `utils/compute-balance-result.ts` (pura). Qué categorías cuentan: tabla `RESULT_CATEGORY_TREATMENT` en `constants/`, según P4 (a): restan `STORE_EXPENSE`, `SALARY_ADVANCE` y `OTHER_EXPENSE` (de caja y fuera de caja); **no** restan `SUPPLIER_PAYMENT` (ya está en el costo de lo vendido), `OWNER_WITHDRAWAL`, `CLOSING_WITHDRAWAL` ni ningún ingreso.
- **Resultado discriminado (P4):** una línea por concepto: ventas sin impuestos menos reembolsos, costo de lo vendido, y una línea por cada categoría que resta (separando "de caja" y "fuera de caja"), con el total al pie. Debajo, en un bloque aparte "Información (no resta)", los pagos a proveedor y los retiros (del dueño, de cierre y "Retirar efectivo"), cada uno con su aclaración: "Ya está en el costo de lo vendido" y "Es plata que sale de la caja, no un gasto". Los aportes (en turno o con "Aportar efectivo") son ingresos: no entran en el resultado y figuran en el flujo de caja, en los movimientos por categoría. Con costos estimados o faltantes (`costSnapshotIsEstimate` o `costSnapshot` nulo), aviso "incluye costos estimados". Aclaración fija: "Las comisiones de Mercado Pago todavía no se descuentan" (S9).
- **CSV:** en el cliente, mismo patrón que `AnalyticsCsvExport`.

### 4.15 Gastos fuera de caja (etapa 18)

- `createStoreExpenseAction({ storeId, branchId?, category, amount, reason, description?, receiptUrl?, spentAt })`. Permiso `can_view_reports` (y el dueño) (S5). Categorías de egreso salvo `CLOSING_WITHDRAWAL`. Monto ≤ `ORDER_MAX_TOTAL`.
  - **Transacción y bloqueos** (hallazgo 9 de la revisión 2): tienda `KEY SHARE` → si viene `branchId`, sucursal `KEY SHARE` con `lockOpenBranchForStockData` (archivada → `errors.branch.notFound`) → insert. Sin esto, un gasto podía quedar en una sucursal que se archivó en el medio. No hay ciclo: es el mismo orden que asignar un pendiente.
- `voidStoreExpenseAction({ expenseId, reason })`. Mismo permiso. No se editan (mismo criterio que S3). Tienda `KEY SHARE` → `updateMany` condicionado a `voidedAt IS NULL` (si no cambió ninguna fila: `STORE_EXPENSE_ALREADY_VOIDED`).
- **Foto:** `useMediaManager` / `MediaField` con `uploadType: 'receipt'` y `entityId = storeId`. Antes de usarlo, verificar que `upload-media.action.ts` y `delete-media.action.ts` chequean el acceso a la tienda para ese tipo (hoy nadie lo usa).

### 4.16 Turnos sin conexión (etapa 19)

- La cola del POS suma operaciones de turno (`open` / `close` / `movement`) con `clientReferenceId`, en el mismo IndexedDB y con el mismo lock entre pestañas. Se suben **antes** que las ventas del mismo dispositivo.
- La venta encolada guarda el id de turno del dispositivo. Si el turno se abrió sin conexión, guarda su `clientReferenceId` y el servidor lo traduce.
- **Choque** (misma caja o misma persona): el servidor acepta la primera que llega. La segunda se guarda con `status = CONFLICT` (no ocupa la caja ni cuenta como "el turno abierto de la persona"; los índices parciales filtran por `OPEN`), marcada "choque sin conexión", sus ventas y movimientos se vinculan a ella, su cierre se registra igual, y el dueño recibe `OFFLINE_OPEN_CONFLICT` (P2 (a)).
- Mismo orden de bloqueos que abrir y cerrar en línea (4.0). La apertura sin conexión también lee el modo con `getStoreCashSettingsData(tx)` **después** de tomar la tienda (hallazgo 4 de la revisión 2). Si al subir la tienda ya está en "Sin cajas", la apertura no se registra (el servidor contesta "no aplica" sin error, para que la cola no la mande a revisión) y las ventas de ese turno quedan "sin caja", como toda venta en "Sin cajas" (4.0, primera fila).
- **Decisiones de Horacio al arrancar la etapa 19 (2026-11-15):**
  - ✅ **POS que arranca sin conexión** (hallazgo de la etapa 9): cada vez que el POS carga el turno lo guarda en el dispositivo (por tienda y usuario); al arrancar sin conexión usa ese. Se descarta al cerrar el turno.
  - ✅ **Un turno `CONFLICT` sin cerrar frena** archivar la sucursal y cerrar la tienda, igual que un turno abierto (hallazgo de la etapa 14b: `hasOpenCashShiftsData`, `getBranchCashBlockersData` y lo que lea turnos para el cierre automático).
  - ✅ **Reembolso de MP sobre un turno `CONFLICT` ya cerrado:** deja su ajuste posterior igual que un turno `CLOSED` (pendiente de la etapa 8b en `record-mp-reversal-adjustment`).
- **Decisiones de Horacio en la corrección de la revisión 1 (2026-11-15):**
  - ✅ **(a) Cerrar desde la pantalla de cajas un `CONFLICT` sin cerrar:** la pantalla de cajas muestra los turnos `CONFLICT` sin cerrar en su propia lista ("Turnos en conflicto sin cerrar"), con "Cerrar turno" para el supervisor y el dueño, y el cierre en línea los acepta. Conservan su estado y no tocan `lastClosedCash` (la misma regla en los tres caminos que cierran: en línea, desde la cola y sin conteo). Si el cierre encolado del dispositivo llega después, no pisa el del supervisor: el servidor responde `closedElsewhere` y el POS le avisa al cajero qué conteo no se registró (aviso que queda en pantalla hasta cerrarlo).
  - ✅ **El POS no muestra como abierto un turno cuyo cierre sigue en la cola** (menor 2 de la vuelta anterior).
- **Decisión de Horacio en la corrección de la revisión 2 (2026-11-15):**
  - ✅ **Hallazgo 4, opción (b): el conteo del cajero cuando otro ya cerró su turno.** Cuando el cierre encolado encuentra el turno ya cerrado por otra persona (`closedElsewhere`), el cierre queda en la cola como `requires_review` con un error propio que muestra el conteo y el retiro del cajero, hasta que el cajero lo quite. Sin cambios en el servidor ni en el historial de actividad. Reemplaza el aviso fijo en pantalla de la decisión (a).
- **Riesgo aceptado (menor 5 de la revisión 2): relojes.** El `createdAt` de un movimiento sin conexión es la hora del dispositivo y el `closedAt` de un cierre en línea, la del servidor. Con el reloj del dispositivo adelantado, un movimiento hecho antes del cierre de un supervisor puede quedar "después" y va a revisión (`CASH_SHIFT_NOT_OPEN`). No se pierde plata: el cajero lo ve en la cola.
- **Riesgo aceptado (hallazgo 3 de la revisión 2):** una apertura encolada espera al cierre anterior del mismo cajero mientras ese cierre no esté en revisión. Si el cierre pasa a revisión después, la apertura sube y puede quedar como choque falso.
- **Riesgo aceptado (hallazgo 3 de la revisión 1):** una pestaña del POS abierta con el código anterior al despliegue ve las operaciones de caja encoladas como si fueran ventas (las cuenta en el cartel, su panel falla al abrirse y las intenta subir, lo que demora la subida en la pestaña nueva). Solo en tiendas con la bandera, en el mismo dispositivo y con las dos pestañas abiertas; se resuelve recargando la pestaña vieja. Ver `HALLAZGOS.md`.

### 4.17 Retirar y aportar efectivo con la caja libre (Q2, requisitos §13.4)

Dos acciones simétricas, de supervisor, que mueven efectivo de una caja **libre** sin abrir un turno. Las dos dejan un
`CashMovement` con `shiftId = null` (el `CHECK` de 3.4 solo admite estas dos categorías sin turno) y cambian
`lastClosedCash`, que el próximo turno ve como "En el cierre anterior quedaron $X".

**Retirar efectivo** (Q2). Sirve para una caja bloqueada por el plan, para una tienda que pasó a "Sin cajas" y, en
general, para sacar plata de una caja libre entre turnos (por ejemplo, antes de archivarla).
- **Acción:** `withdrawRegisterCashAction({ registerId, amount, reason })`.
- **Entrada (Yup, `schemas/register-cash-between-shifts.schema.ts`):** `registerId` string requerido; `amount` > 0, 2 decimales, ≤ `CASH_AMOUNT_MAX` (3.2); `reason` 1-500.
- **Permiso:** `can_supervise_cash_registers` (el dueño siempre). Exige la bandera (4.18), pero **no** el modo: funciona con la tienda en "Sin cajas".
- **Validaciones:** caja de la tienda (archivada → `CASH_REGISTER_UNAVAILABLE`); sin turno abierto en la caja (`CASH_REGISTER_IN_USE`: "Cerrá el turno y retirá al cerrar"); `amount ≤ lastClosedCash` (`CASH_WITHDRAWAL_EXCEEDS_CASH`).
- **Transacción y bloqueos:** tienda `KEY SHARE` → caja `NO KEY UPDATE` (choca con abrir, cerrar y archivar esa caja) → relee `deletedAt` y lee el turno abierto de la caja (lectura simple: toda apertura espera en la caja) → inserta `CashMovement` `EXPENSE / OWNER_WITHDRAWAL` con `shiftId = null` y el motivo → `lastClosedCash -= amount`.
  - **No toma la sucursal** (hallazgo 6 de la revisión 2), porque solo **baja** el efectivo de una caja. Contra archivar la sucursal (sucursal `FOR UPDATE` y después cajas `NO KEY UPDATE`): si el archivado confirma primero, el retiro relee `deletedAt` bajo el bloqueo de la caja y rechaza; si el retiro confirma primero, el archivado lee el efectivo ya bajado. En el peor caso, el archivado leyó el efectivo de antes y rechaza de más, y el usuario vuelve a intentar.
- **Efectos:** `notifyCashEvent`: `fireLog` (`CASH_REGISTER_WITHDRAWAL`); egreso grande → `LARGE_EXPENSE`.
- **Errores:** `errors.cashRegisters.unavailable`, `.inUse`, `.withdrawalExceedsCash`, `.forbidden`, `.notAvailable`.

**Aportar efectivo** (requisitos §13.4: "Aporte del dueño" sin turno). Sirve sobre todo para dejar la plata de un pago a
proveedor entre turnos (R3, 4.8) y, en general, para dejar cambio o reponer efectivo en una caja libre.
- **Piezas:** `contributeRegisterCashService` (la transacción con los bloqueos de abajo) + `contributeRegisterCashAction({ registerId, amount, reason })`. La escritura (insert del movimiento sin turno y `lastClosedCash += amount`) vive en `data/record-register-cash-between-shifts.data.ts`, que **supone los bloqueos ya tomados** y no toma ninguno. `assignSupplierPaymentAction` con `contributeNow` y la caja libre llama a esa función de datos después de sus propios bloqueos (4.8), que siguen el mismo orden.
- **Entrada (Yup, mismo archivo de esquemas):** igual que retirar.
- **Permiso:** `can_supervise_cash_registers` (el dueño siempre). Exige la bandera **y** un modo distinto de `DISABLED` (`CASH_REGISTERS_DISABLED`): meter plata en una caja de una tienda que no usa cajas no tiene sentido. El modo se lee adentro de la transacción, después de la tienda (4.0).
- **Validaciones:** caja de la tienda, activa y no bloqueada por el plan (`CASH_REGISTER_UNAVAILABLE`: nadie podría abrir un turno ahí para usar esa plata); sin turno abierto en la caja (`CASH_REGISTER_IN_USE`: "Hay un turno abierto en esta caja: registrá el ingreso en ese turno").
- **Transacción y bloqueos:** tienda `KEY SHARE` → `getStoreCashSettingsData(tx)` → sucursal de la caja `KEY SHARE` (`lockOpenBranchForStockData`; cerrada → `errors.branch.notFound`) → caja `NO KEY UPDATE` → relee `deletedAt` y lee el turno abierto de la caja (lectura simple) → inserta `CashMovement` `INCOME / OWNER_CONTRIBUTION` con `shiftId = null` → `lastClosedCash += amount`.
  - **Sí toma la sucursal**, a diferencia de retirar: el aporte **sube** el efectivo. Sin la sucursal, un archivado en curso podría leer la caja en $0, esperar la caja y archivarla con la plata recién aportada adentro. Con la sucursal se ordenan: o el aporte ve la sucursal archivada, o el archivado ve el efectivo.
- **Efectos:** `notifyCashEvent`: `fireLog` (`CASH_REGISTER_CONTRIBUTION`).
- **Errores:** `errors.cashRegisters.unavailable`, `.inUse`, `.disabled`, `.forbidden`, `.notAvailable`, `errors.branch.notFound`.

**Dónde se ven los dos:** en la fila de la caja (pantalla de cajas) y en el detalle del turno siguiente, como
**"Movimientos entre turnos"** (los movimientos sin turno de esa caja entre el cierre anterior y la apertura), para que el
pase de caja se entienda. Ninguno se anula (4.7): lo que entró o salió ya lo contó el turno siguiente, y un error se
corrige con el movimiento contrario. En el balance, el retiro figura como "Retiro del dueño" y el aporte como "Aporte del
dueño"; ninguno entra en el resultado (P4).

### 4.18 La bandera de cajas (P1 (c))

Hasta que el alcance completo esté probado, ninguna tienda real ve ni activa cajas.
- **Dónde vive:** `features/cash-registers/constants/cash-registers-release.constants.ts`:
  - `CASH_REGISTERS_RELEASED = false`;
  - `CASH_REGISTERS_PREVIEW_STORE_IDS: readonly string[]`: las tiendas de prueba de Horacio (ids de `stores`), para probar cada etapa en la base compartida.
  - Y la función pura `isCashRegistersAvailable(storeId)` en `utils/is-cash-registers-available.ts` = `RELEASED || PREVIEW_STORE_IDS.includes(storeId)`. Es una constante y no una variable de entorno: las variables de entorno son zona compartida con Arturo y el plan Hobby de Vercel obliga a que él despliegue igual; una constante se revisa en el PR y se usa igual en servidor y cliente.
- **Quién la enciende:** Horacio, con un PR de la etapa 20 que pone `CASH_REGISTERS_RELEASED = true` y vacía la lista de prueba, después de la prueba manual completa (etapa 20). Las tiendas de prueba se suman a la lista con un commit en la etapa 1 (o cuando haga falta).
- **Qué queda oculto con la bandera apagada** (para toda tienda fuera de la lista):
  - **El modo:** `getStoreCashSettingsData` devuelve `DISABLED` (4.0), así que el POS, "Registrar pago", reembolsos, seña, cambios y anulaciones se ven y se comportan como hoy.
  - **El servidor rechaza** con `CASH_REGISTERS_NOT_AVAILABLE` toda acción de cajas que escribe: ajustes con `mode ≠ DISABLED`, crear, renombrar y archivar cajas, abrir turno, retirar y aportar efectivo, asignar, corregir, pagar y cancelar pagos a proveedor, gastos fuera de caja.
  - **Pantallas:** la entrada "Cajas" (escritorio y celular); las rutas `operations/cash-registers`, `operations/cash-registers/shifts/[shiftId]`, el ticket `(print)/…/cash-shifts/[shiftId]/print` y `analytics/balance` devuelven `notFound()`; el botón "Balance" de Analíticas; la tarjeta de turnos de más de 24 h; la línea de caja de cada pago en el detalle de la orden ("Caja principal · turno de Ana" o "Sin caja"), que se oculta en `DISABLED` (6.2); la barra del POS, que ni siquiera llama a `getMyCashShiftAction` si `!isCashRegistersAvailable(storeId)` (6.1).
  - **Permisos:** las tres casillas nuevas no se muestran en los diálogos de invitar y editar empleado. Los valores se guardan igual, con el preajuste del rol (un Encargado queda con "Supervisar cajas" prendido aunque no se vea, P5 (a)), y "marcar todos" solo recorre las casillas visibles, para no cambiar las ocultas sin que se vea.
- **Qué corre igual para todas las tiendas** (no se ve y no cambia nada para el usuario): la "Caja principal" que se crea con cada sucursal, las columnas de permisos con sus valores por defecto, el `paidAt` de las ventas sin conexión (T12, es una corrección), los bloqueos nuevos de 4.12 (no encuentran turnos), el helper de MP (no encuentra turnos) y la tienda `KEY SHARE` al archivar una sucursal. Además, dos cambios que **sí** se notan y son correcciones pedidas: en las últimas órdenes del POS, "hoy" pasa a ser el día argentino y la lista se recarga después de cada venta (R-11, etapa 12; el alcance sigue siendo toda la tienda, requisitos §13.4); y aceptar una invitación siendo ya empleado activo se rechaza y esa invitación queda cancelada (4.12, etapa 14a).
- **Cuando se enciende:** las tiendas reales arrancan en "Sin cajas" (no tienen fila de ajustes, R1). Nada más cambia hasta que el dueño elige otro modo.

---

## 5. Cambios en código existente

### 5.1 Todos los caminos que escriben pagos y reembolsos

| # | Camino | Archivo | Escribe | Turno | Cambio |
|---|---|---|---|---|---|
| 1 | Venta POS, pagar ahora | `create-order-transaction.service.ts:539` → `add-order-payment.data.ts:60` | `OrderPayment` | El de quien vende | `resolvePaymentCashShift` + `cashShiftId` |
| 2 | Venta POS, seña de reserva | `:602` | `OrderPayment` | El de quien vende | Igual |
| 3 | Venta POS, preventa | `:614` | `OrderPayment` | — | La acción rechaza `PREORDER` (M17). Se pasa `cashShiftId` igual, por consistencia |
| 4 | Venta POS sin conexión | mismos, con `moment.offline` | `OrderPayment` | El del dispositivo | `cashShiftId` de la cola, `paidAt` de la venta, ajuste si el turno cerró |
| 5 | Pedido de la tienda | `createStorefrontOrderService` → misma transacción, sin pagos | — | — | Nada (canal `STOREFRONT`, sin pagos) |
| 6 | Registrar pago | `add-order-payment.service.ts:119` | `OrderPayment` | El de quien cobra | `resolvePaymentCashShift('COUNTER')` |
| 7 | Cambiar método | `change-order-payment-method.service.ts:101,109` | cancela + crea | El del pago original | R6, hereda turno, ajuste si cerrado, `reason` |
| 8 | Anular pago | `void-order-payment.data.ts:72` | cancela | El del pago | R6, ajuste si cerrado, `reason` |
| 9 | Reembolso local | `create-order-refund.service.ts:81` | `OrderRefund` | El de quien reembolsa (si es de la caja) | `cashSource`, `cashShiftId` |
| 10 | Devolver seña al cancelar | `cancel-order.service.ts:142` | `OrderRefund` | Igual | `depositDecision.cashSource` |
| 11 | Vencer reservas (cron) | `expire-reservations.service.ts:79` → cancelar | — | — | Nada: solo cancela órdenes `UNPAID`, sin seña |
| 12a | Reembolso por MP desde Lanzate: reserva | `process-mp-refund.service.ts:162` → `create-pending-mp-api-refund.data.ts:13` | `OrderRefund PENDING` | — | Nada (todavía no salió plata) |
| 12b | Reembolso por MP desde Lanzate: queda `SUCCEEDED` | `process-mp-refund.service.ts:237-248` | `OrderRefund` | — | `recordMpReversalAdjustmentData` (4.11) |
| 12c | Reembolso por MP desde Lanzate: adopta la fila del webhook, o la reserva ya estaba `SUCCEEDED` | `process-mp-refund.service.ts:232-237` | borra la reserva o nada | — | El mismo helper (idempotente: normalmente no escribe) |
| 12d | Reembolso por MP: "ya reembolsado" desde el panel de MP | `process-mp-refund.service.ts:185-200` | `OrderRefund` → `SUCCEEDED` | — | El mismo helper, si `updateMany` cambió la fila |
| 13a | Webhook / conciliación / regreso del checkout, paso 1: cierra la reserva de Lanzate | `apply-mp-payment-to-order.service.ts:145` → `record-mp-refunds.data.ts:51` | `OrderRefund` → `SUCCEEDED` | — | El mismo helper |
| 13b | Ídem, paso 2: refunds y contracargos que faltan | `record-mp-refunds.data.ts:73` | `OrderRefund` | — | El mismo helper, por cada fila |
| 14 | Webhook: segundo pago aprobado | `apply-mp-payment-to-order.service.ts:202` | `OrderPayment` | Ninguno (llega por webhook) | Nada |
| 15 | Webhook: captura de un link | `:279`, `:293` | `OrderPayment` | Ninguno | Nada |
| 16 | Link de pago de la tienda | `get-storefront-mp-payment-link.service.ts:111,113` | `OrderPayment PENDING` | Ninguno | Nada (tienda pública, no se toca) |
| 17 | Retirar links viejos | `retire-order-mp-payment-links.service.ts:23` | cancela `PENDING` | — | Nada |
| 18 | Referencia y alias | `update-payment-reference.data.ts:24`, `snapshot-payment-alias.data.ts:71` | metadata | — | Nada |
| 19 | Marcar revisadas las líneas de un reembolso | `mark-order-refund-items-reviewed.data.ts:14` | metadata | — | Nada |
| 20 | `updateOrderPaymentStatusData` | `update-order-payment-status.data.ts:14` | — | — | Nadie la llama (código muerto, no se toca) |
| 21 | Reactivar pedido cancelado | `reopen-cancelled-order.service.ts` | no escribe pagos | — | Nada |

### 5.2 Archivos que cambian

**Ventas (zona de Horacio)**
- `features/sales/types/order-creation.types.ts`: `PosOrderInput.cashShiftId?: string | null`; `AddOrderPaymentDataInput.cashShiftId?`, `paidAt?`; `CreateOrderTransactionInput.cashActor?`; `CancelOrderInput.depositDecision` suma `cashSource`; `CreateOrderRefundInput.cashSource?`, `actor?`.
- `features/sales/types/pos-order-rules.types.ts`: códigos de aviso `CASH_SHIFT_UNKNOWN`, `CASH_SHIFT_MISSING`.
- `features/sales/schemas/order-creation.schema.ts`: `cashShiftId` opcional y nullable.
- `features/sales/data/add-order-payment.data.ts`: escribe `cashShiftId` y `paidAt`.
- `features/sales/services/create-order-transaction.service.ts`: resolución del turno, ajuste tardío, aviso tardío.
- `features/sales/services/create-pos-order.service.ts`, `actions/create-pos-order.action.ts`: pasan el actor de caja.
- `features/sales/services/add-order-payment.service.ts`, `actions/add-order-payment.action.ts`: actor y turno.
- `features/sales/services/change-order-payment-method.service.ts`, `actions/change-order-payment-method.action.ts`, `types/order-management.types.ts`, `schemas/order-management.schema.ts`: R6, `reason`, herencia, ajuste.
- `features/sales/data/void-order-payment.data.ts`, `services/void-order-payment.service.ts`, `actions/void-order-payment.action.ts`: igual.
- `features/sales/services/create-order-refund.service.ts`, `actions/create-order-refund.action.ts`: `cashSource`.
- `features/sales/data/create-order-refund.data.ts`: acepta `cashSource` y `cashShiftId`.
- `features/sales/services/cancel-order.service.ts`, `actions/cancel-order.action.ts`: `cashSource` de la seña.
- `features/sales/data/record-mp-refunds.data.ts`: llama al helper de `MP_REVERSAL` en los pasos 1 y 2 y devuelve `reversalShiftIds`.
- `features/sales/types/webhook.types.ts`: `RecordMpRefundsResult.reversalShiftIds`.
- `features/sales/services/apply-mp-payment-to-order.service.ts`: avisos `LATE_ADJUSTMENT` después del commit.
- `features/marketplace/services/process-mp-refund.service.ts`: el helper en las tres ramas del paso 3 y en "ya reembolsado".
- `features/sales/utils/describe-offline-warnings.ts`: los dos códigos nuevos.
- `features/sales/constants/messages.ts`: errores nuevos de ventas que dependen de cajas.
- `features/sales/data/get-last-orders-for-drawer.data.ts`, `actions/get-last-orders-for-drawer.action.ts`, `hooks/use-pos-last-orders-drawer.ts`, `hooks/use-pos-last-orders.ts`, `data/get-last-orders-by-store.data.ts`: con turno abierto, alcance por turno; sin turno (y en "Sin cajas"), toda la tienda como hoy; "hoy" en hora argentina; recarga después de cada venta (S1 + R-11, requisitos §13.4).
- `features/sales/components/pos-page-content.tsx`, `pos-branch-selector.tsx`, `pos-header.tsx`, `checkout-form/pos-checkout-form-content.tsx`: barra de turno, sucursal fija o recordada, `cashShiftId` en la venta y en la cola.
- `features/sales/components/order-detail/order-refund-dialog.tsx`, `cancel-order-dialog.tsx`, `add-payment-dialog.tsx`, `change-payment-method-dialog.tsx`, `payment-card-row.tsx`, `order-detail-payments-list.tsx`, `order-detail-payments-fetcher.tsx`, `types/order-detail.types.ts`, `data/get-order-detail.data.ts`: medio del reembolso, efectivo sin turno, R6, turno de cada pago.
- `app/api/sales/expire-reservations/route.ts`: suma el aviso de 24 h.
- `features/stores/data/lock-branches-for-stock.data.ts`: solo el JSDoc, una línea que remite a la regla de cajas (se reusa `lockOpenBranchForStockData`).

**Zonas de Arturo** (listadas en la sección 11)
- `prisma/schema.prisma` y la migración.
- `features/employees/constants/employee-permissions.constants.ts` (más `CASH_PERMISSION_KEYS`), `employee-defaults.constants.ts`, `types/employee.types.ts`, `schemas/employee.schema.ts`, `data/insert-store-employee.data.ts`, `data/insert-store-invitation.data.ts`, `data/update-store-invitation.data.ts` (`cancelPendingStoreInvitationData`, etapa 14a), `data/update-store-employee.data.ts`, `data/get-employee-diff-snapshot.data.ts`, `services/invitation-acceptance.service.ts`, `services/employee-management.service.ts`, `actions/leave-store.action.ts`, `actions/edit-employee.action.ts`, `components/invite-employee-dialog.tsx` y `components/edit-employee-dialog.tsx` (ocultar las casillas de caja con la bandera apagada). En `invitation-acceptance.service.ts`, además, el rechazo de un empleado activo (4.12, etapa 14a), con la clave `errors.employees.alreadyMember`.
- `features/stores/data/get-store-access-context.data.ts` (`EMPLOYEE_PERMISSIONS_SELECT`).
- `features/global/constants/activity-diff-fields.constants.ts`, `features/global/constants/activity-log.constants.ts`.
- `features/stores/services/create-store.service.ts`, `create-branch.service.ts`, `delete-branch.service.ts`, `transfer-main-and-delete-branch.service.ts`, `delete-store.service.ts`, `actions/delete-store.action.ts` (metadata), `force-close-abandoned-stores.service.ts`, `features/stores/constants/messages.ts`.
- `features/subscriptions/config/accountLimits.constants.ts`, `accountLimits.utils.ts`, `features/subscriptions/types/subscription.ts`: `cashRegistersPerBranch`.
- `features/notifications/constants/notification-display.constants.ts`, `utils/format-notification-message.ts`.
- `features/stores/constants/store-admin-sidebar.constants.tsx` (`getSubNavButtons`, operaciones: "Cajas" después de "Empleados", sin atajo propio), `features/stores/components/store-side-nav.tsx` (filtro por `href`, no por índice: dueño, `can_manage_branches` o `can_supervise_cash_registers`, y la bandera), `features/stores/components/bottom-nav/operations-actions-panel.tsx` (celular), `features/stores/constants/store-page-header.constants.ts` (`getOperationsSubsectionConfig`: `"cash-registers"`). `StoreAdminSidebar` no se toca (código muerto, hallazgo 8 de 2.1).
- `app/[locale]/(private)/stores/[subdomain]/analytics/page.tsx`: botón "Balance".
- `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx`: tarjeta de turnos abiertos hace más de 24 h (solo dueño).
- `features/global/actions/media/upload-media.action.ts`, `delete-media.action.ts`: solo si el chequeo de acceso para `receipt` falta (etapa 18).
- `messages/es.json`, `messages/en.json`.

---

## 6. Interfaz

Componentes globales (según `agent-os/refactor-log.md` §2): `Button`, `Badge`, `ToggleGroup`, `SelectField`,
`NumberField` (sin stepper: es dinero), campos de texto de `features/global/components/form/`, `Dialog` responsivo,
`SheetDrawer`, `IndustrialTableShell` / `IndustrialTableHeader` / `IndustrialTableRow`, `IndustrialCard`, `EmptyState`,
`ErrorState`, `Spinner`, `ListSkeleton` / `TableSkeleton`, `ViewDetailsButton`, `OptionSelect` para filtros,
`SelectableChip` para los chips del balance, `formatCurrency`, `MediaField`, `EmailLayout`, `PrintPageShell`. No se
toca la tienda pública.

### 6.1 POS
- **`PosCashShiftBar`**: en la barra de arriba (junto a sucursal y número) y en `PosHeader` (pantalla completa y celular). Con turno: "Caja principal · desde 09:12" con `Badge success`. Sin turno en `OPTIONAL`: `Badge warning` "Sin turno" y botón "Abrir caja". En `DISABLED` (o con la bandera apagada) no se muestra. Se abre el panel con un clic; no hay atajo propio (hallazgo 24).
- **`PosCashShiftPanel`** (`SheetDrawer`, mismo patrón que el cajón de últimas órdenes): ventas del turno (cantidad), movimientos (cada uno con su monto), pagos pendientes a proveedor de la caja, botones "Ingreso/Egreso", "Cerrar caja". Con cierre ciego, sin totales, salvo para el dueño y los supervisores (Q1). **Pagos pendientes (etapa 16):** cada fila de la lista gana un botón "Pagar" si el usuario tiene `can_record_cash_movements` y el turno es del servidor (`!shift.clientReferenceId`); en el paso 1 del cierre, también solo en el POS (`isPos`), no desde el cierre de la pantalla de cajas; el diálogo de pagar es lo único de pagos a proveedor que vive en el POS. "$Y reservados" solo si quien mira ve el esperado.
- **`OpenCashShiftDialog`**: sucursal (`SelectField`, con la recordada), caja (solo las libres; las en uso y las bloqueadas por plan, deshabilitadas con explicación), "En el cierre anterior quedaron $X", `NumberField` "Contaste", y si difiere, `Textarea` de motivo obligatoria con el texto "Queda registrada una diferencia de $Y y se avisa al dueño".
- **`CloseCashShiftDialog`** en pasos: 1) "¿Registraste todos los pagos y gastos de este turno?" con atajo a movimientos; 2) conteo de efectivo (sin esperado si es ciego para quien cierra) y declarados opcionales por método (Mercado Pago verificado no se declara: se muestra "verificado por MP"); 3) resultado: esperado, contado, diferencia; motivo si supera la tolerancia; 4) retiro y "queda en caja"; 5) listo: "Imprimir ticket" y "Se mandó por mail a …". Si quien cierra es el dueño o supervisa (también en su propio turno, Q1) o el cierre no es ciego, el paso 2 muestra el esperado en vivo y no llama a revelar.
- **`CashMovementDialog`**: `ToggleGroup` Ingreso/Egreso, `SelectField` categoría (según tipo), `NumberField` monto, motivo, proveedor con autocompletado para las dos categorías de proveedor.
- **Modo obligatorio sin turno (empleado)**: el área de venta muestra `EmptyState` "Para vender, abrí una caja" con el botón. El dueño ve el aviso pero vende.
- **Sucursal**: con turno, el selector queda deshabilitado con tooltip "Fija por tu turno en Caja X. Cerrá el turno para cambiar". Sin turno, recuerda la última por persona y tienda en `localStorage` (`pos:lastBranch:<userId>:<storeId>`) en vez de la principal. Al cargar, la recordada se valida contra las sucursales activas que ya recibe el selector: si se archivó, se descarta y se usa la principal (hallazgo 22).
- **Cajón y widget de últimas órdenes** (requisitos §13.4; hallazgo 7 de la revisión 2): con turno abierto, solo las ventas del turno. Sin turno, en cualquier modo (y siempre en "Sin cajas" o fuera de la bandera), **toda la tienda, como hoy**, con dos correcciones que valen para todas las tiendas: "hoy" es el día argentino (`startOfDayInTimeZone`) y la lista se recarga al terminar una venta (R-11). Con cierre ciego, en el turno, cada venta con su monto pero sin sumas.
- **Errores del POS**: `CASH_SHIFT_CHANGED` recarga el turno y avisa con `toast`; `CASH_SHIFT_REQUIRED` abre el diálogo de apertura.
- **Carga y errores** (hallazgo 5 de la revisión 2): si `!isCashRegistersAvailable(storeId)`, el cliente **no llama** a `getMyCashShiftAction` y no se muestra nada de cajas. Con la bandera: cargando, `Skeleton` en la barra. Si la **primera** carga falla (el modo no se conoce), no se muestra nada: una tienda en "Sin cajas" no tiene por qué ver un error de cajas, y el servidor igual aplica el modo (en "Obligatorio", la venta de un empleado sin turno vuelve con `CASH_SHIFT_REQUIRED` y se abre el diálogo de apertura). Si falla una **recarga** con el modo ya conocido como distinto de "Sin cajas", la barra muestra un `ErrorState` compacto con "Reintentar".

### 6.2 Detalle de la orden
- **Reembolso local y devolución de la seña**: `ToggleGroup` "Efectivo de la caja" / "Fuera de la caja (transferencia u otro)". Sin turno, la primera opción deshabilitada con "Abrí una caja para devolver efectivo" (habilitada para el dueño, con "Queda sin caja"). Aviso R4 en amarillo si `exceedsExpected`. En "Sin cajas" no se muestra.
- **Registrar pago**: un empleado sin turno ve "Efectivo" deshabilitado con explicación solo en `REQUIRED`; en `OPTIONAL` lo puede elegir y el pago queda "sin caja" (P3 (b)).
- **Cambiar método y anular**: los botones se esconden si R6 no lo permite; con turno cerrado, el diálogo pide motivo y avisa "Se registra como ajuste del turno de X del 10/11".
- **Cada pago**: una línea chica "Caja principal · turno de Ana" o "Sin caja", **solo si el modo efectivo no es `DISABLED`** (hallazgo 5 de la revisión 2). Y solo en pagos cobrados (`CAPTURED`): en `PENDING`, `CANCELLED` u otro estado no se muestra. ✅ Decidido por Horacio (2026-11-13, pregunta 1 de `reviews/stage-11-tests-1.md`). En "Sin cajas" o fuera de la bandera no se muestra (§2: "no se ve nada de cajas"). El modo viene en el contexto de caja que ya trae `get-order-detail.data.ts` (etapa 11).

### 6.3 Administración
- **`operations/cash-registers`** (nueva): guard de la página (hallazgo 7): dueño, `can_manage_branches` o `can_supervise_cash_registers`, y la bandera; si no, `notFound()`. Por sucursal, tabla industrial de cajas (nombre, estado `Badge` libre/en uso/bloqueada por plan, efectivo que quedó, cajero y desde cuándo). Acciones: crear, renombrar, archivar (`can_manage_branches`); cerrar turno ajeno, "Retirar efectivo" de una caja libre con efectivo y "Aportar efectivo" en una caja libre (supervisor; el aporte, solo con un modo distinto de "Sin cajas"). Panel "Configuración" (modo, tolerancia, cierre ciego, umbral de egreso grande) solo para `can_manage_branches`; quien solo supervisa ve las cajas sin los botones de configurar. Tarjeta de turnos abiertos hace más de 24 h (dueño y supervisores). Pestaña "Historial de turnos" (dueño y supervisores) con filtros sucursal, caja, cajero y fechas; `ListSkeleton`; `EmptyState` "Todavía no hay turnos cerrados". **Pagos a proveedor (etapa 16):** el supervisor asigna, corrige y cancela pagos a proveedor: botón "Asignar pago a proveedor" en la fila de la caja (oculto en "Sin cajas", ✅ P3, y en cajas bloqueadas por el plan), línea "reservados" en la fila y, debajo de la tabla de cajas de cada sucursal, la tabla de pendientes (corregir, cancelar y, en una caja en uso, pagar, solo con "Movimientos de caja"). Los pendientes llegan solo a quien supervisa.
- **`RegisterCashBetweenShiftsDialog`** (`register-cash-between-shifts-dialog.tsx`), un solo diálogo con `mode: "withdraw" | "contribute"`: "En la caja quedaron $X", `NumberField` "Cuánto retirás" (≤ X) o "Cuánto aportás", motivo obligatorio.
- **`operations/cash-registers/shifts/[shiftId]`** (nueva): apertura, cierre y los tres números (diferencia al cierre, ajustes posteriores, diferencia explicada), totales por método (MP verificado aparte), movimientos (anulados tachados, "registrado al cierre" marcado), movimientos entre turnos (retiros y aportes con la caja libre, 4.17), ajustes, correcciones, pagos del turno con enlace a la orden, botones "Corregir conteo" (supervisor) e "Imprimir". En un cierre ciego en el que el primer conteo (`revealedCountedCash`) difiere del final, muestra "Primer conteo: $X" junto al contado (hallazgo 15). Un cajero solo puede ver su turno abierto y, al cerrarlo, su comprobante. **Cambiado al implementar (2026-11-14, decisión de Horacio):** el detalle lo ven solo el dueño y quien tiene `can_supervise_cash_registers`, también el de un turno abierto; el cajero ve su turno en el POS y, al cerrarlo, el ticket. Ver "Lo que cambió al implementar", etapa 13.
- **Ticket**: `(print)/stores/[subdomain]/cash-shifts/[shiftId]/print`, contenido de S12.
- **Balance** (`analytics/balance`): filtros, chips, bloques de 4.14 (resultado discriminado y el bloque "Información (no resta)"), "Exportar CSV", "Nuevo gasto" (diálogo con `MediaField`), `EmptyState` sin datos, `ErrorState` si falla.
- **Empleados**: las tres casillas nuevas aparecen en los diálogos (que recorren las claves de permisos) solo con la bandera encendida para esa tienda (4.18). El preajuste del rol "Encargado" prende "Supervisar cajas", como el resto de sus permisos; el de "Empleado" lo deja apagado (P5 (a)). El dueño lo ajusta después.
- **Navegación**: "Cajas" en el submenú de Operaciones (escritorio y celular), para dueño, `can_manage_branches` o `can_supervise_cash_registers`, con la bandera; "Balance" como botón en Analíticas, con la bandera.
- Las rutas nuevas siguen `node_modules/next/dist/docs/` (en Next 16, `params` es una promesa y `error.tsx` recibe `retry`).

### 6.4 Textos nuevos
Bajo `store.cashRegisters.*` (pantallas, diálogos, categorías, estados, modos, "Retirar efectivo", "Aportar efectivo", "Primer conteo",
"Movimientos entre turnos", la entrada "Cajas" del menú), `errors.cashRegisters.*` (incluido `notAvailable`), `errors.employees.alreadyMember`,
`notifications.CASH_REGISTER_ALERT.<kind>`, `store.sales.offline.warnings.CASH_SHIFT_*`, `orders.refund.cashSource.*`,
`store.analytics.balance.*`, y las etiquetas de los tres permisos (en `PERMISSION_LABELS`, que hoy están en español en
la constante, y en `activityLog.fields`). Siempre en `es.json` y `en.json`, al lado de la clave hermana.

---

## 7. Permisos

| Acción o pantalla | Permiso |
|---|---|
| Ver la barra de caja y su turno (`getMyCashShiftAction`) | Acceso a la tienda |
| Abrir, cerrar y revelar el turno propio; vender en él; listar las cajas abribles (`listOpenableRegistersAction`) | `can_operate_cash_register` (+ `can_create_orders` para vender, como hoy) |
| Registrar y anular movimientos del turno propio abierto; autocompletar proveedores (`listCashSupplierNamesAction`) | `can_record_cash_movements` (el autocompletado, también el supervisor) |
| Marcar pagado un pago a proveedor (4.8) | `can_record_cash_movements` y ser el cajero del turno abierto de esa caja, o dueño o supervisor (✅ P1, 2026-11-15, Arturo). Pagar desde la tabla de la pantalla de cajas exige además que la página pase `canRecordMovements` |
| Ver los pagos pendientes a proveedor | El cajero en su turno (`getMyCashShiftAction`), o un supervisor en la pantalla de cajas (no hay acción de listado propia) |
| Cerrar un turno ajeno, corregir un conteo, anular un movimiento de un turno cerrado, cambiar o anular pagos de turnos cerrados, asignar, corregir y cancelar pagos a proveedor, **retirar y aportar efectivo** con la caja libre (4.17) | `can_supervise_cash_registers` |
| Historial de turnos (`listCashShiftsAction`) y detalle de un turno ajeno (`getCashShiftDetailAction`) | `can_supervise_cash_registers` (§11). Un cajero, solo el detalle de su turno abierto o del que acaba de cerrar. **Cambiado al implementar (2026-11-14, decisión de Horacio):** sin excepción para el cajero; su turno cerrado lo ve en el ticket (`canViewCashShiftReceipt`). Ver "Lo que cambió al implementar", etapa 13 |
| Cambiar o anular un pago de un turno abierto ajeno | `can_supervise_cash_registers` (además del permiso que ya pide cada botón) (R6) |
| Aviso R4 (`getRefundCashCheckAction`) | El del diálogo: `can_process_refunds` (reembolso) o `can_update_orders` (cancelar con seña) |
| Pantalla de cajas (`operations/cash-registers`) y `listStoreCashRegistersAction` | `can_manage_branches` o `can_supervise_cash_registers` |
| Ajustes de cajas; crear, renombrar y archivar cajas | `can_manage_branches` |
| Balance, gastos fuera de caja | `can_view_reports` |
| Ticket de cierre | Quien cerró, el cajero del turno, supervisores |
| Todo | El dueño (R5) |

Todo lo de cajas exige además la bandera (4.18) para esa tienda.

El rol de la invitación es solo un preajuste editable (P5 (a)): "Encargado" arranca con "Supervisar cajas" prendido,
como el resto de sus permisos; "Empleado", apagado. El valor por defecto de la columna es `false` (el de "Empleado"):
los Encargados que ya existen en la base quedan con el permiso apagado hasta que el dueño lo prenda. No hace falta
rellenarlo: va a haber una limpieza total de la base antes de usarse con clientes (requisitos §1), y con la bandera
apagada la casilla ni se ve. Se acepta que un Encargado viejo y uno nuevo queden distintos (hallazgo 2).

Los permisos que ya piden registrar pago (`can_update_orders`), cambiar método (`can_update_orders`), anular
(`can_process_refunds`) y reembolsar (`can_process_refunds`) no cambian: las reglas de caja se suman.

---

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde |
|---|---|---|
| Dos aperturas de la misma caja a la vez | La segunda espera la caja y recibe `CASH_REGISTER_IN_USE` | 4.3, caja `NO KEY UPDATE` + índice parcial |
| La misma persona abre dos cajas a la vez | La segunda recibe `CASH_SHIFT_ALREADY_OPEN` | Índice `one_open_per_user` |
| Venta en curso mientras se cierra el turno | El cierre espera (hasta 10 s) y la cuenta | 4.5, turno `NO KEY UPDATE` contra `SHARE` |
| Venta que llega justo después del cierre (en línea) | `CASH_SHIFT_CHANGED`; el POS recarga y pide abrir caja (o vende sin caja en `OPTIONAL`) | 4.0 |
| Venta sin conexión de un turno ya cerrado | Se vincula a ese turno y escribe un ajuste `LATE_OFFLINE_SALE` | 4.9 |
| Venta sin conexión con un turno que el servidor no conoce | "Sin caja" + aviso en la venta | 4.0 |
| Supervisor cierra el turno de alguien que sigue vendiendo | Su próxima venta da `CASH_SHIFT_CHANGED` | 4.0 |
| Reembolso en efectivo mayor que el esperado | Aviso, no bloquea | 4.10 |
| Cambio de método de un pago de turno cerrado | Ajuste −viejo +nuevo; la diferencia original queda | 4.9 |
| Contracargo de MP de una venta de turno cerrado | Ajuste MP informativo, aviso | 4.11 |
| Cerrar con turno ajeno y cierre ciego | Quien cierra (supervisor) ve el esperado | 4.5 |
| Movimiento cargado después de revelar | Queda `recordedAfterReveal` y se avisa al cerrar | 4.5, 4.7 |
| Archivar sucursal con turno abierto, efectivo o pagos pendientes | Rechazo con mensaje | 4.12 |
| Archivar sucursal mientras alguien abre turno | Una espera a la otra por la sucursal | 4.3 / 4.12 |
| Cerrar tienda con turnos abiertos | Rechazo | 4.12 |
| Tienda abandonada con turnos abiertos | Se cierran sin conteo | 4.12 |
| Quitar empleado con turno abierto | Se cierra sin conteo en la misma transacción | 4.12 |
| Pasar a "Sin cajas" con turnos abiertos | Rechazo | 4.1 |
| Pasar a "Sin cajas" mientras alguien abre | Tienda `FOR UPDATE` contra `KEY SHARE`: el cambio ve el turno | 4.1 |
| Bajar de plan con más cajas que el límite | Las más nuevas quedan bloqueadas; un turno abierto en ellas se puede cerrar | 4.2 |
| Turno abierto hace días | Aviso una vez (cron) y tarjeta en el inicio | 4.13 |
| Dos cajeros marcan pagado el mismo pago a proveedor | El segundo ve `PAID` | 4.8 |
| Anular el egreso de un pendiente pagado cuya caja ya está archivada | Se rechaza con `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` (✅ P5). Queda una carrera teórica con un archivado simultáneo, que se acepta | 4.8 |
| Una caja con un turno `OPEN` y otro `CONFLICT` sin cerrar | Pagar y asignar con aporte van al `OPEN` (`getOpenCashShiftIdOfRegisterData` lee solo `OPEN`); con solo un `CONFLICT`, la caja es `FREE` | 4.8, 4.16 |
| Sucursal sin caja (creada por el código viejo) | `ensureMainCashRegisterData` la crea al listar | 4.2 |
| Dos aperturas sin conexión que chocan | La segunda queda `CONFLICT` con aviso (etapa 19, P2 (a)) | 4.16 |
| Un supervisor cierra desde Cajas un `CONFLICT` y después llega el cierre encolado del dispositivo | El encolado no escribe nada; el POS avisa al cajero qué conteo no se registró (`closedElsewhere`) | 4.16 |
| Movimiento sin conexión que llega a un turno ya cerrado | Hecho antes del cierre: queda en ese turno con un ajuste posterior en efectivo. Hecho después: a revisión | 4.16 |
| Cerrar en el POS con conexión mientras la cola tiene ventas o movimientos de ese turno | El cierre se encola y sube después de ellos | 4.16 |
| Sesión de otro usuario en el mismo dispositivo con ventas encoladas | Ya resuelto (punto 8): cada venta guarda su usuario; ahora también su turno | `pos-point-8-offline-sales.md` |
| Empleado dado de baja con el POS abierto | Su próxima acción falla; al recargar no entra | Ya existe |
| Movimiento cargado mientras se cierra ese turno | Sin deadlock: el movimiento tiene la tienda antes y el turno en `SHARE`; el insert apunta a la caja con `KEY SHARE`, que no choca con el `NO KEY UPDATE` del cierre. El cierre espera al movimiento y lo cuenta | 4.0 |
| Cierre normal a la vez que el cierre automático de esa tienda | El cierre automático cierra turnos antes de tomar la tienda `FOR UPDATE`; el cierre normal tomó la tienda `KEY SHARE` primero. Uno espera al otro y el segundo ve el turno cerrado (`autoCloseCashShift` relee y no hace nada) | 4.0, 4.12 |
| Abrir turno a la vez que se da de baja al empleado o se le quita "Operar caja" | Se ordenan en la fila del empleado: o la apertura se rechaza, o la baja cierra el turno recién abierto | 4.3, 4.12 |
| Supervisor o dueño que cierra su propio turno con cierre ciego | Ve el esperado en vivo (Q1) | 4.4, 4.5 |
| Caja bloqueada por el plan con efectivo, o tienda que pasó a "Sin cajas" con efectivo en las cajas | Un supervisor usa "Retirar efectivo" (sin turno); después se puede archivar | 4.17 |
| Archivar una caja o una sucursal con efectivo | Rechazo que dice cómo resolverlo ("Retirá el efectivo con 'Retirar efectivo'") | 4.2, 4.12 |
| Cerrar la tienda con efectivo en cajas o pagos pendientes a proveedor | Se cierra; el efectivo y los pendientes quedan anotados en el historial de actividad (Q3). Con turnos abiertos, rechazo | 4.12 |
| Asignar un pago pendiente mientras se archiva la sucursal o la caja | Asignar toma sucursal → caja (`SHARE`, o `NO KEY UPDATE` con aporte): espera al archivado y después ve la caja archivada → rechazo | 4.8 |
| El dueño deja plata para un proveedor con la caja libre | Asignar con aporte: ingreso "Aporte del dueño" sin turno y `lastClosedCash` sube; el próximo turno la cuenta al abrir, sin diferencia | 4.8, 4.17 |
| Aportar efectivo mientras se archiva la sucursal | El aporte toma la sucursal `KEY SHARE` antes de la caja: o ve la sucursal archivada y rechaza, o el archivado ve el efectivo y rechaza | 4.17 |
| Aportar efectivo en una caja que se abre en ese momento | Los dos toman la caja `NO KEY UPDATE`: o el aporte ve el turno y rechaza ("registrá el ingreso en ese turno"), o la apertura ve el `lastClosedCash` ya sumado | 4.17 |
| Gasto fuera de caja en una sucursal que se archiva en ese momento | El gasto toma la sucursal `KEY SHARE`: o ve la sucursal archivada y rechaza, o el archivado espera | 4.15 |
| Empleado activo que acepta otra invitación de la misma tienda | Rechazo `errors.employees.alreadyMember`; sus permisos no cambian y la invitación pasa a `CANCELLED` en una sentencia aparte, después del `rollback`, para que no ocupe un lugar del límite | 4.12 |
| Dos invitaciones `PENDING` al mismo mail, aceptadas a la vez por alguien que nunca fue empleado | La segunda espera en el advisory `employee_accept:<storeId>:<userId>`, ve la fila activa que dejó la primera, rechaza con `alreadyMember` y su invitación queda `CANCELLED`. Los permisos son los de la primera | 4.0, 4.12 |
| La misma invitación aceptada dos veces a la vez | Como hoy, la segunda no la puede pasar a `ACCEPTED`; ahora además rechaza antes por `alreadyMember`, y la cancelación condicionada a `PENDING` no pisa el `ACCEPTED` de la primera | 4.12 |
| Abrir turno mientras el dueño pasa la tienda a "Sin cajas" | La apertura lee el modo después de tomar la tienda: o el cambio ve el turno y rechaza (S6), o la apertura ve "Sin cajas" y rechaza | 4.0, 4.3 |
| Falla la primera carga del turno en el POS (no se sabe si la tienda usa cajas) | No se muestra nada; el servidor sigue aplicando el modo | 6.1 |
| Dos primeros guardados de los ajustes a la vez | Los ordena la tienda (`NO KEY UPDATE`); el segundo hace `update` | 4.1 |
| Reembolso de MP registrado a la vez por el webhook y por Lanzate, en cualquier orden, o "ya reembolsado" desde el panel de MP | Un solo ajuste `MP_REVERSAL` por reembolso (`orderRefundId` único, `ON CONFLICT DO NOTHING`) | 4.11 |
| Venta sin conexión con un turno de otra sucursal (cola vieja o manipulada; el POS fija la sucursal del turno) | Se vincula al turno igual (la plata entró en ese cajón), sin rechazo ni aviso | 4.0 |
| Empleado que pide la baja de su cuenta con un turno abierto | El turno queda abierto (la baja de cuenta no desactiva empleos); lo cierra un supervisor o el dueño, al que le llega el aviso de 24 h | 4.12 |
| La sucursal recordada en el POS se archivó | Se descarta al cargar y se usa la principal | 6.1 |
| Tienda fuera de la bandera con una fila de ajustes en "Opcional" (por ejemplo, una tienda de prueba que se sacó de la lista) | Se comporta como "Sin cajas". Antes de sacar una tienda de la lista hay que **cerrar sus turnos, retirar el efectivo de sus cajas y resolver o cancelar sus pagos pendientes a proveedor** (hallazgo 8 de la revisión 2): fuera de la bandera, "Retirar efectivo" y las cuatro acciones de pagos a proveedor (asignar, corregir, pagar y cancelar) se rechazan con `NOT_AVAILABLE`, pero las reglas de S7 siguen corriendo, así que esa tienda no podría archivar sus sucursales | 4.18, etapa 20 |

---

## 9. Tests

Reglas: `bun run test` para unitarios (listar antes qué agarra el filtro; nunca correr `*.integration.test.ts`); los que
tocan la base son `*.dbtest.ts` y corren con `bun run test:db` con `TEST_DATABASE_URL`. La base ya existe: Supabase en local, `lanzate_test` en `127.0.0.1:54322` (`agent-os/standards/feature-pipeline.md` §4 y §5), y se usa desde la etapa 1 (T28): la etapa 1 le aplica su migración y corre ahí su `dbtest`. Si `test:db` no conecta, el agente devuelve `BLOQUEADO` pidiendo `start-test-db.ps1`; nunca se usa otra base.

| Etapa | Unitarios | De base (`*.dbtest.ts`) |
|---|---|---|
| 1 | `isCashRegistersAvailable` (lista y `RELEASED`), `getStoreCashSettingsData` con la bandera apagada devuelve `DISABLED`, `blockedRegistersByPlan` | Alta de tienda y de sucursal crean una sola caja activa, llamada "Caja principal"; `ensureMain` dos veces no duplica. Se escriben y se corren en la etapa 1, contra la base de pruebas, después de aplicarle la migración (T28) |
| 2 | Claves de permisos, preajustes por rol (Encargado con los tres prendidos; Empleado con operar y movimientos prendidos y "Supervisar cajas" apagado, P5 (a)), esquema de empleado, diálogos sin las casillas con la bandera apagada y "marcar todos" sin prender las ocultas | — |
| 3-4 | `computeShiftExpected` (con MP verificado y no verificado), `requiresCloseReason` (tolerancia: 300/500 pasa, 800/500 pide, 0/0 nada, 1/0 pide, 500/500 pasa), categorías por tipo, visibilidad del cierre ciego (cajero sin sumas; dueño y supervisor con sumas también en su turno, Q1), **orden de bloqueos** (9.1) | Abrir (caja ocupada, persona con turno, diferencia sin motivo, empleado sin "Operar caja", modo leído después de la tienda), índices parciales y los dos `CHECK`, `P2002` traducido a `CASH_SHIFT_ALREADY_OPEN`, cerrar (esperado correcto con ventas, reembolsos y movimientos; retiro; `lastClosedCash`), revelar, movimiento con turno cerrado rechazado, carrera venta ↔ cierre, carrera movimiento ↔ cierre sin deadlock |
| 5-6 | Orden de bloqueos de ajustes, cajas, retiro y aporte (9.1); visibilidad por permiso de la pantalla y del menú; bandera | Crear caja con límite, archivar con efectivo / pendientes / última, retirar efectivo (caja en uso rechazada, más que lo que hay rechazado), aportar efectivo (caja en uso rechazada, "Sin cajas" rechazado, `lastClosedCash` sube), dos guardados de ajustes a la vez |
| 7, 8a, 8b | `resolvePaymentCashShift` (tabla de 4.0 completa, con P3 (b)), ajustes por cambio y anulación, orden de bloqueos de venta, cobro, cambio, reembolso y helper de MP (9.1) | Venta en `REQUIRED` sin turno (empleado rechazado, dueño sin caja), venta en otra sucursal, venta sin conexión a turno cerrado (ajuste), cobro posterior en efectivo sin turno (rechazado en `REQUIRED`, "sin caja" en `OPTIONAL`), cambio de método en turno cerrado (supervisor sí, cajero no), reembolso desde la caja y fuera, seña devuelta desde la caja, `MP_REVERSAL` en los cuatro órdenes de llegada (un solo ajuste o ninguno si el turno está abierto) |
| 9-10 | Componentes con `render-with-intl`: barra, apertura, sucursal fija o recordada (y descartada si se archivó), modo obligatorio, cierre en pasos (ciego, no ciego, supervisor en su turno), movimiento | — |
| 11 | `ToggleGroup` del reembolso y de la seña deshabilitado sin turno, efectivo en "Registrar pago" deshabilitado solo en `REQUIRED`, botones según R6 | — |
| 12 | Alcance del cajón y del widget (con turno, el turno; sin turno o en "Sin cajas", toda la tienda; "hoy" argentino), recarga después de la venta, ticket con los datos de S12 | Cajón con turno: solo las ventas del turno; sin turno: las de toda la tienda desde la medianoche argentina |
| 13 | Historial, `computeExplainedDifference`, primer conteo visible | Corrección; un cajero no lee un turno ajeno |
| 14a | Orden de bloqueos de bajas y de aceptar invitación, con el advisory antes del `SELECT` del empleado (9.1); `acceptInvitationService` cancela la invitación solo ante `alreadyMember` y después de la transacción | Quitar empleado y quitar permiso cierran el turno; apertura contra baja; empleado activo que acepta otra invitación (rechazo, permisos sin cambios, invitación `CANCELLED` y lugar del límite liberado); empleado inactivo que vuelve (se reactiva); dos invitaciones `PENDING` al mismo mail aceptadas a la vez (una entra, la otra `alreadyMember` y `CANCELLED`); la misma invitación aceptada dos veces a la vez (queda `ACCEPTED`) |
| 14b | Orden de bloqueos de archivar sucursal, cerrar tienda y cierre automático (9.1) | Archivar sucursal rechaza; cerrar tienda rechaza con turnos y anota efectivo y pendientes; cierre automático cierra |
| 15 | Texto de cada `kind`, destinatarios | Aviso 24 h una sola vez |
| 16 | Esquemas; permisos de las cuatro acciones; despacho de `SUPPLIER_PAYMENT_PAID` (monto igual no avisa, distinto avisa con la diferencia, nunca al actor, sin `LARGE_EXPENSE`); `notifyCashEvent` de los cuatro eventos; lista, diálogos y tabla con `render-with-intl`; escribir "que" y "www" en el motivo del diálogo de pagar con el POS montado; orden de bloqueos de pagos a proveedor (9.1) | Pagar un pendiente dos veces a la vez, pagar y cancelar a la vez, monto distinto, pagar sin turno en la caja (rechazo), pagar después de "Ver diferencia" (`recordedAfterReveal`), corregir y cancelar solo en `PENDING`, caja bloqueada por el plan o archivada (rechazo), asignar en "Sin cajas" con y sin aporte (rechazo), asignar contra archivar (nunca queda un pendiente en una caja archivada), asignar con aporte con turno (ingreso en el turno) y con la caja libre (ingreso sin turno, `lastClosedCash` sube), anular el egreso devuelve el pendiente y permite pagarlo otra vez, y se rechaza con `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` si la caja está archivada (✅ P5), con un `CONFLICT` sin cerrar y un `OPEN` en la misma caja, pagar y asignar con aporte van al `OPEN`, y con solo un `CONFLICT` la caja es `FREE` y el aporte sube `lastClosedCash`; las cuatro acciones sin bandera devuelven `NOT_AVAILABLE` |
| 17 | `computeBalanceResult` (P4 (a), resultado discriminado), agrupación por día argentino, CSV | Balance con pagos de varios días y sucursales |
| 18 | Esquema del gasto; orden de bloqueos del gasto (9.1) | Gasto con y sin sucursal, en una sucursal archivada (rechazo), anulado fuera del balance |
| 19 | Selección de la cola con operaciones de turno | Choque de aperturas |

### 9.1 Tests de orden de bloqueos

Unitarios, sin base, con una transacción falsa que anota cada consulta cruda y cada `create`/`update` de Prisma en una
sola lista (mismo estilo que `__tests__/features/product-expiry/approve-batch-adjustment-lock-order.test.ts` y
`stock-lock-order.test.ts`). Cada test afirma: (1) la secuencia exacta de bloqueos, con su modo; (2) que **ningún insert
aparece antes** de los bloqueos de las filas a las que apunta (tienda, sucursal, caja, turno, pago pendiente); (3) que
**ninguna consulta usa `FOR UPDATE`** sobre `cash_registers`, `cash_shifts`, `cash_supplier_payments`, `cash_movements`
ni `store_employees`. Archivos:

| Archivo | Etapa | Casos |
|---|---|---|
| `__tests__/features/cash-registers/lock-order/open-shift-lock-order.test.ts` | 3 | Empleado: tienda `KEY SHARE` → `store_employees` `SHARE` → sucursal `KEY SHARE` → caja `NO KEY UPDATE` → insert del turno. Dueño: sin la fila de empleado. Empleado sin fila activa: rechaza sin tocar la caja |
| `.../close-shift-lock-order.test.ts` | 4 | Cerrar con retiro: tienda → caja `NO KEY UPDATE` → turno `NO KEY UPDATE` → `createMany` de totales → update del turno → insert del egreso → update de la caja. Sin retiro: sin insert del egreso. Revelar: tienda → turno `NO KEY UPDATE`. Cierre sin conteo con turno ya cerrado: caja → turno → relee → no escribe |
| `.../movement-lock-order.test.ts` | 4 | Movimiento: tienda → turno `SHARE` → insert. Anular (turno abierto): tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → update. Anular (turno cerrado): ídem + insert del ajuste al final |
| `.../admin-lock-order.test.ts` | 5 | Ajustes a `DISABLED`: tienda `FOR UPDATE` primero; a otro modo: tienda `NO KEY UPDATE` primero; los dos antes del upsert. Crear caja: tienda → sucursal → advisory → insert. Archivar caja: tienda → sucursal → advisory → caja `NO KEY UPDATE` → update. Retirar efectivo: tienda → caja `NO KEY UPDATE` → insert → update (sin sucursal). Aportar efectivo: tienda → (lectura del modo) → sucursal `KEY SHARE` → caja `NO KEY UPDATE` → insert → update |
| `.../sales-paths-lock-order.test.ts` | 7, 8a | Venta del POS con turno: tienda → sucursales → turno `SHARE` → número → … → pagos. Registrar pago: orden `FOR UPDATE` → turno `SHARE` → pago. Cambiar método en turno cerrado: orden → turno `SHARE` → cancela → crea → ajustes. Reembolso desde la caja: orden → turno `SHARE` → reembolso |
| `.../mp-reversal-lock-order.test.ts` | 8b | Helper con turno cerrado: turno `SHARE` → `INSERT … ON CONFLICT DO NOTHING`; con turno abierto: turno `SHARE` y nada más; pago sin turno: ninguna consulta de cajas. Se llama en los pasos 1 y 2 de `recordMpRefundsData`, en las tres ramas del paso 3 y en "ya reembolsado" (con espías sobre el helper) |
| `.../lifecycle-lock-order.test.ts` | 14a (empleados e invitación) y 14b (sucursal, tienda y cierre automático) | Quitar empleado con turno: tienda → empleado `NO KEY UPDATE` → (lectura del turno) → caja → turno → update del turno → update del empleado. Quitar "Operar caja": ídem. Aceptar invitación: tienda `KEY SHARE` → advisory `employee_accept:<storeId>:<userId>` → empleado `NO KEY UPDATE` por tienda y usuario → (activo) nada más en la transacción, y la cancelación condicionada de la invitación después; (inactivo o sin fila) upsert. Archivar sucursal: tienda `KEY SHARE` → sucursales `FOR UPDATE` → … → update de cajas. Cierre automático: las transacciones de turno van antes de la que toma la tienda `FOR UPDATE`, y esa no toca `cash_registers` ni `cash_shifts` salvo para leer |
| `.../supplier-payments-lock-order.test.ts` | 16 | Asignar sin aporte: tienda → (lectura del modo) → sucursal → caja `SHARE` → insert. Asignar con aporte y turno abierto: tienda → (lectura del modo) → sucursal → caja `NO KEY UPDATE` → turno `SHARE` → inserts. Asignar con aporte y caja libre: tienda → (lectura del modo) → sucursal → caja `NO KEY UPDATE` → inserts → update de la caja. Corregir y cancelar: tienda → pago `NO KEY UPDATE`. Pagar: tienda → (lectura del turno abierto de la caja, solo `OPEN`) → turno `SHARE` → pago `NO KEY UPDATE` → insert del egreso → update del pago. Anular un egreso vinculado: tienda → turno `SHARE` → movimiento `NO KEY UPDATE` → pago `NO KEY UPDATE` → (lectura de `deletedAt` de la caja) → update del movimiento → reabre el pago → desvincula el movimiento. Ninguna consulta usa `FOR UPDATE` (desvincular toma uno implícito, 4.0; el test no lo ve) |
| `.../store-expense-lock-order.test.ts` | 18 | Gasto con sucursal: tienda `KEY SHARE` → sucursal `KEY SHARE` → insert. Sin sucursal: tienda → insert. Anular: tienda → `updateMany` |

Además, una carrera real por etapa donde importa, en `*.dbtest.ts` (contra la base de pruebas, T28):
movimiento ↔ cierre del mismo turno (etapa 4), apertura ↔ baja del empleado (etapa 14a), dos aceptaciones de la misma persona (etapa 14a), webhook ↔ Lanzate registrando
el mismo reembolso de MP (etapa 8b).

**Tienen que seguir pasando:** `__tests__/features/sales/later-payments.dbtest.ts`, `order-cancel-refund.service.dbtest.ts`,
`order-payment-webhook-refund.dbtest.ts`, `create-pos-order.data.dbtest.ts`, `mp-payment-change.dbtest.ts`,
`payment-surcharges.dbtest.ts`, `offline-queue-rules.test.ts`, `pos-order-schema.test.ts`, `pos-order-rules.test.ts`,
`payment-methods-label.test.ts`, `actions/get-last-orders-for-drawer.action.test.ts`, `features/employees/__tests__/*.test.ts`,
`__tests__/features/stores/delete-store-service.test.ts`, `branch-limits.dbtest.ts`,
`features/notifications/__tests__/fire-notification.test.ts`.

---

## 10. Decisiones técnicas

- ✅ **T1. Feature propia `features/cash-registers/`.** Las cajas tienen pantallas, datos y reglas propios; ventas solo llama a `resolvePaymentCashShift` y a los ajustes.
- ✅ **T2. Ajustes en una tabla nueva (`StoreCashSettings`), no en `StorePosSettings`.** El permiso es distinto (`can_manage_branches` contra `can_manage_store` de la página de ajustes del POS) y la migración solo agrega una tabla.
- ✅ **T3. El servidor decide el turno.** El cliente manda el id que cree abierto solo para detectar cambios en línea (`CASH_SHIFT_CHANGED`) y como dato del dispositivo sin conexión (§5, venta sin conexión).
- ✅ **T4. Orden de bloqueo tienda → empleado → orden → sucursal → caja → turno → pago pendiente → número → stock, antes de cualquier insert** (4.0), contando las claves foráneas. Encaja en el orden documentado en `lock-branches-for-stock.data.ts` y `sales-bajo-stock-lock-order.md`, sin cambiarlo.
- ✅ **T5. Índices parciales en el SQL**, como `branches_one_main_per_store_idx`.
- ✅ **T6. Arqueo congelado en tablas** (`CashShiftMethodTotal`), ajustes (`CashShiftAdjustment`, una fila por método con `groupId`) y correcciones (`CashShiftCountCorrection`) aparte. El turno cerrado nunca se reescribe; la "diferencia explicada" se calcula: `contado − (esperado + Σ ajustes de efectivo)`, usando el contado corregido si hay corrección.
- ✅ **T7. Usuarios sin clave foránea** en las tablas de caja, como `Order.createdByUserId`: no se toca `User` y una baja nunca borra historia.
- ✅ **T8. Un solo tipo de notificación (`CASH_REGISTER_ALERT`) con `payload.kind`.** Diez valores de enum nuevos multiplicarían el riesgo de compatibilidad de 3.6 y los archivos de notificaciones de Arturo.
- ✅ **T9. El aviso de 24 h va en `/api/sales/expire-reservations`** (cron existente de ventas, cada 10 min por pg_cron), con `staleAlertedAt` para no repetir.
- ✅ **T10. "Caja principal" creada en las transacciones de alta, más relleno en la migración y `ensure` defensivo.** El nombre es el literal "Caja principal" (los datos de la tienda no se traducen; se puede renombrar). Es solo un nombre: no hay marca de principal (T30).
- ✅ **T11. Límite por plan calculado al vuelo**, sin columna: bajar o subir de plan no requiere escribir nada.
- ✅ **T12. Un pago sin conexión guarda la hora de la venta en `paidAt`.** Hoy guarda la de la subida (`add-order-payment.data.ts:70`) y el balance lo contaría en otro día.
- ✅ **T13. Cambiar método conserva el turno y la hora del pago original.** El dinero entró en ese turno; si no, cambiar el método movería plata entre turnos.
- ✅ **T14. Todo reembolso de MP (desde Lanzate o desde el panel de MP) de un pago con turno cerrado es un ajuste informativo.** Es el mismo dinero devuelto, lo inicie quien lo inicie.
- ✅ **T15. El dueño sin turno puede devolver efectivo "sin caja".** R5 ("el dueño puede todo") es posterior a la regla de §6.
- ✅ **T16. El cierre automático de tiendas abandonadas cierra los turnos sin conteo**, en vez de bloquearse: no hay dueño que los cierre. Lo hace en transacciones propias, **antes** de tomar la tienda `FOR UPDATE`; si en el medio se abrió otro, esa tienda se reintenta en la próxima corrida. Pedir la baja de la cuenta no se bloquea por turnos (la tienda se cierra después, por ese camino).
- ✅ **T17. En "Sin cajas" nada cambia para el usuario:** sin elección de medio en el reembolso (`cashSource = null`), sin barra en el POS.
- ✅ **T18. En "Obligatorio", un empleado sin turno no hace ninguna venta del POS**, tampoco "Pagar después" ni reservas: "el POS no deja vender".
- ✅ **T19. Una persona tiene un turno abierto por tienda**, no en todo Lanzate: puede trabajar en dos tiendas. Confirmado por el usuario (Q4).
- ✅ **T20. Abrir y cerrar turnos sin conexión es la etapa 19**, antes de encender la bandera. Hasta esa etapa, abrir y cerrar pide conexión; las ventas sin conexión llevan su turno desde la etapa 9.
- ✅ **T21. No se puede archivar la última caja activa de una sucursal activa**, igual que no se puede archivar la última sucursal.
- ✅ **T22. Ningún camino de caja toma `FOR UPDATE` sobre filas de cajas ni de `store_employees`; escriben con `FOR NO KEY UPDATE` y leen estable con `FOR SHARE`.** (Con una excepción implícita: desvincular el egreso de un pendiente, 4.0.) La tienda es la única fila que un camino de caja toma `FOR UPDATE` (los ajustes al pasar a "Sin cajas", 4.1), y lo hace primero. Así el bloqueo automático de las claves foráneas (`KEY SHARE`) nunca espera a un camino de caja, y el cierre igual espera a las ventas en curso del turno (hallazgo 1).
- ✅ **T23. La bandera es una constante con una lista de tiendas de prueba**, no una variable de entorno (4.18): las variables de entorno son zona compartida y el despliegue lo hace Arturo igual; la constante se revisa en el PR y sirve en servidor y cliente.
- ✅ **T24. "Retirar efectivo" y "Aportar efectivo" son movimientos sin turno** (`CashMovement.shiftId` opcional, con un `CHECK` que solo lo permite para `OWNER_WITHDRAWAL` y `OWNER_CONTRIBUTION`), no un turno técnico: dejan el rastro (quién, cuánto, por qué) sin inventar un turno que nadie abrió (Q2; requisitos §13.4).
- ✅ **T25. Un ajuste `MP_REVERSAL` por reembolso, garantizado por un índice único** (`orderRefundId`) y un único helper llamado en cada transición a `SUCCEEDED` (4.11). No depende de quién registre primero.
- ✅ **T26. Archivar una sucursal toma antes la tienda `KEY SHARE`** (una línea nueva en `delete-branch.service.ts` y `transfer-main-and-delete-branch.service.ts`): sin eso, archivar sucursal (sucursal → cajas) y el cierre automático (tienda → sucursales) se podrían cruzar ahora que los dos tocan cajas.
- ✅ **T27. Aceptar una invitación siendo empleado activo se rechaza** (requisitos §13.4), con un advisory por persona y la fila del empleado bloqueada adentro de la transacción de hoy (4.0, 4.12), y la invitación rechazada pasa a `CANCELLED` en una sentencia aparte para no ocupar lugar del límite (revisión 3). Corrige de paso que los permisos cambien sin historial. No se bloquea el **envío** de la invitación: alcanza con que no se pueda aceptar (fuera de alcance, sección 13).
- ✅ **T28. La base de pruebas es requisito desde la etapa 1, y ya existe** (hallazgo 11 de la revisión 2 y hallazgo 2 de la revisión 3; requisitos §13.4). Es Supabase en local, `lanzate_test` en `127.0.0.1:54322`, con todas las migraciones del repo (`agent-os/standards/feature-pipeline.md` §4 y §5). La etapa 1 le aplica `add_cash_registers` con `PRISMA_DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bunx prisma migrate deploy` (leyendo que Prisma diga `127.0.0.1:54322` antes de seguir) y corre ahí `main-register-on-branch.dbtest.ts`; desde entonces, cada etapa corre sus `*.dbtest.ts` con `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db <filtro>`. Si no conecta, el agente devuelve `BLOQUEADO` pidiendo que se levante con `E:\personal-dev\lanzate-testdb\start-test-db.ps1`; nunca se usa otra base. Esta base no es R-02 de la hoja de ruta: R-02 es separar la base de desarrollo de la de producción, y sigue pendiente (`feature-pipeline.md` §4), así que la regla de migraciones aditivas sigue en pie. Ningún paso del plan escribe en la base de producción para probar: ni SQL a mano ni scripts.
- ✅ **T29. Montos de caja en `Decimal(14, 2)`** (3.2), con `CASH_AMOUNT_MAX` para conteos y montos que salen de sumas: un turno largo no puede trabar su cierre por desborde. Son tablas nuevas: no cuesta nada.
- ✅ **T30. Sin `CashRegister.isMain`** (hallazgo 14 de la revisión 2): "Caja principal" es el nombre de la caja que se crea con la sucursal. Se ahorra un índice parcial, la lógica de pasar la marca al archivar y un test. T21 ya impide quedarse sin cajas.
- ✅ **T31. La etapa 9 entra en la ventana de cuidado** (hallazgo 3 de la revisión 2): cambia el checkout, la cola sin conexión y el selector de sucursal del POS de todas las tiendas.
- ✅ **P1 (c). El lanzamiento no espera a cajas.** Se construye todo el alcance, en orden, detrás de la bandera (4.18), que se enciende cuando el alcance completo esté probado (etapa 20). Sección 12.
- ✅ **P2 (a). Choque de aperturas sin conexión:** el turno que perdió queda aparte (`CONFLICT`, "choque sin conexión"), con sus ventas, movimientos y cierre, y aviso al dueño (4.16).
- ✅ **P3 (b). Efectivo fuera del POS sin turno:** solo se rechaza en "Obligatorio"; en "Opcional" queda "sin caja" (4.0, 4.9). El reembolso desde la caja sigue §6 (sin turno, la opción está deshabilitada).
- ✅ **P4 (a). Resultado:** restan "Gastos del local", "Adelanto de sueldo" y "Otro"; no restan "Pago a proveedor", los retiros ni los ingresos. Se muestra discriminado, con pagos a proveedor y retiros aparte como información (4.14).
- ✅ **P5 (a). Preajustes:** "Encargado" arranca con "Supervisar cajas" prendido, como el resto de sus permisos; "Empleado", apagado. El rol es solo un preajuste editable (sección 7).
- ✅ **P6. Se saca el ajuste "QR de MP confirmado tarde".** El POS verifica el QR antes de crear la venta, así que ese caso no puede pasar. No queda tipo reservado ni camino; el aviso de pago huérfano (`ORPHAN_POS_PAYMENT`) sigue como está.
- ✅ **P7.** Diferencia explicada = contado − (esperado + ajustes) (T6).
- ✅ **Q1.** El cierre ciego no aplica al dueño ni a quien tenga "Supervisar cajas", tampoco en su propio turno (4.4, 4.5).
- ✅ **Q2.** "Retirar efectivo", acción de supervisor sin turno (4.17, T24).
- ✅ **Revisión 2 (requisitos §13.4).** Últimas órdenes: sin turno, toda la tienda como hoy, con el día argentino y la recarga corregidos; con turno, solo el turno (6.1). "Aporte del dueño" sin turno, simétrico de "Retirar efectivo" (4.17, 4.8). Empleado activo que acepta otra invitación: se rechaza (T27). Base de pruebas: requisito de los `dbtest` (T28; ya existe, revisión 3).
- ✅ **Q3.** Cerrar la tienda no exige retirar el efectivo ni resolver pendientes a proveedor; se anotan en el historial. Sí exige que no haya turnos abiertos (4.12).
- ✅ **Q4.** Un turno abierto por persona por tienda (T19).
- ✅ **Etapa 16 · P1 (2026-11-15, Arturo).** Marcar pagado un pendiente lo puede hacer el cajero del turno abierto de esa caja, el dueño o un supervisor (regla de 4.7), no solo quien tiene su propio turno (4.8).
- ✅ **Etapa 16 · P2 (2026-11-15, Arturo).** Al anular el egreso de un pendiente pagado, el pendiente vuelve a `PENDING` y el movimiento anulado se desvincula (`supplierPaymentId = null`); queda en el turno y en el Historial (4.8).
- ✅ **Etapa 16 · P3 (2026-11-15, Arturo).** En "Sin cajas" con la bandera prendida se rechaza toda asignación (no solo el aporte) y el botón no aparece; corregir y cancelar siguen funcionando (4.8).
- ✅ **Etapa 16 · P4 (2026-11-15, Arturo).** Pagar un pendiente no avisa por "egreso grande" aunque supere el umbral; solo avisa `SUPPLIER_PAYMENT_DIFFERENCE` si el monto pagado difiere del asignado (4.8, 4.13).
- ✅ **Etapa 16 · P5 (2026-11-17, Arturo).** No se deja anular el egreso de un pago a proveedor si la caja ya está archivada: error `SUPPLIER_PAYMENT_REGISTER_ARCHIVED` ("La caja de este pago a proveedor está archivada. Corregilo con un movimiento contrario."). Las opciones descartadas eran anular y cancelar el pendiente solo (b), o mostrar los pendientes de cajas archivadas (c) (4.7, 4.8).

No quedan preguntas abiertas.

---

## 11. Coordinación con la hoja de ruta (`agent-os/audits/launch-roadmap-2026-11.md`)

### 11.1 Archivos de zonas de Arturo que se tocan (avisarle antes)

| Zona | Archivos | Etapa | Qué se hace |
|---|---|---|---|
| Migraciones | `prisma/schema.prisma`, `prisma/migrations/<fecha>_add_cash_registers/` | 1 | Tablas nuevas, columnas opcionales o con valor por defecto, un valor de enum |
| Sucursales | `features/stores/services/create-branch.service.ts`, `create-store.service.ts` | 1 | "Caja principal" en la misma transacción |
| Límites por plan | `features/subscriptions/config/accountLimits.constants.ts`, `accountLimits.utils.ts`, `features/subscriptions/types/subscription.ts` | 1 | `cashRegistersPerBranch` |
| Permisos de empleados | `features/employees/constants/employee-permissions.constants.ts`, `employee-defaults.constants.ts`, `types/employee.types.ts`, `schemas/employee.schema.ts`, `data/insert-store-employee.data.ts`, `data/insert-store-invitation.data.ts`, `data/update-store-employee.data.ts`, `data/get-employee-diff-snapshot.data.ts`, `services/invitation-acceptance.service.ts`, `components/invite-employee-dialog.tsx`, `components/edit-employee-dialog.tsx`, `features/stores/data/get-store-access-context.data.ts`, `features/global/constants/activity-diff-fields.constants.ts` | 2 | Tres permisos nuevos; casillas ocultas con la bandera apagada; preajuste del Encargado con "Supervisar cajas" prendido (P5 (a)) |
| Historial de actividad | `features/global/constants/activity-log.constants.ts` (y `activity-log-ui.constants.ts` si hace falta la ruta) | 3 (y 4, 5, 13) | Acciones y entidades nuevas (la 13 suma `CASH_SHIFT_COUNT_CORRECTED`) |
| Normalización de errores de Prisma | `features/global/utils/action-wrapper.ts` | 3 | Traduce el `P2002` de `cash_shifts_one_open_per_user_idx` a `CASH_SHIFT_ALREADY_OPEN` (falta en la tabla original, sumada en la revisión de la etapa 3) |
| Navegación de la tienda | `features/stores/constants/store-admin-sidebar.constants.tsx`, `features/stores/components/store-side-nav.tsx`, `features/stores/components/bottom-nav/operations-actions-panel.tsx`, `features/stores/constants/store-page-header.constants.ts`. **Sumados al implementar (revisión de la etapa 6):** `app/[locale]/(private)/stores/[subdomain]/layout.tsx` (le pasa `storeId` a `StoreSideNav` y `accessContext` a `StoreBottomNavRegistrar`), `features/stores/components/store-bottom-nav-registrar.tsx` (calcula `showCashRegisters`), `features/stores/constants/bottom-nav-store.constants.tsx` (pasa `showCashRegisters` al panel), `features/stores/hooks/use-store-page-header-data.ts` (`"cash-registers"` en `OPERATIONS_SUB_PAGES`), `features/stores/types/components.ts` y `features/stores/types/sidebar.types.ts` (props y etiqueta nuevas, todas opcionales). **Etapa 13:** `use-store-page-header-data.ts` suma `isCashShiftDetail` (el detalle de un turno, `operations/cash-registers/shifts/[shiftId]`, arma su propio encabezado, como `isBranchDetail`) | 6 y 13 | "Cajas" en Operaciones, filtrada por `href` (no por índice). Los archivos sumados solo llevan el id de la tienda y los permisos hasta donde se decide si la entrada se ve; sin esos datos la entrada queda oculta |
| Mensajes compartidos | `messages/*.json` (`errors.required`) | 6 | Clave nueva en la raíz de `errors`. La usan también dos esquemas de ventas que ya existían (ver "Lo que cambió al implementar") |
| Inicio del dueño | `app/[locale]/(private)/stores/[subdomain]/operations/(home)/page.tsx` | 15 | Tarjeta de turnos abiertos hace más de 24 h |
| Desactivar empleados | `features/employees/services/employee-management.service.ts`, `actions/leave-store.action.ts`, `actions/edit-employee.action.ts`, `actions/remove-employee.action.ts` (sumado en la revisión de la etapa 14a), `data/update-store-employee.data.ts`, `data/get-employee-diff-snapshot.data.ts` | 14a | Transacción con la fila del empleado bloqueada y cierre del turno. Las tres acciones (quitar, editar, renunciar) además revalidan la pantalla de cajas (`CASH_REGISTERS_SCREEN_ROUTE_PATTERN`), porque pueden cerrar un turno. **Etapa 13:** las tres revalidan también el detalle del turno (`CASH_SHIFT_DETAIL_ROUTE_PATTERN`) |
| Pagos a proveedor | `features/global/constants/activity-log.constants.ts` (cuatro acciones `CASH_SUPPLIER_PAYMENT_*`), `features/notifications/utils/format-cash-register-alert-message.ts` (`supplier: payload.supplierName ?? '?'`) y `features/notifications/types/notification.types.ts` (`supplierName?: string`) | 16 | Aditivo; `cash-alert-messages.test.ts` sigue pasando. Zona del POS de Horacio: `features/sales/components/pos-page-content.tsx` (monta el diálogo de pagar y apaga los atajos con un diálogo de cajas abierto) |
| Aceptar invitaciones | `features/employees/services/invitation-acceptance.service.ts`, `features/employees/data/update-store-invitation.data.ts` (función nueva `cancelPendingStoreInvitationData`), `messages/*.json` (`errors.employees.alreadyMember`) | 14a | **Cambio de comportamiento para todas las tiendas** (sin bandera): un empleado activo que acepta otra invitación de la misma tienda recibe un rechazo, sus permisos no cambian y esa invitación pasa a cancelada (requisitos §13.4, T27). Avisarle a Arturo en forma explícita |
| Archivar sucursales y cerrar la tienda | `features/stores/services/delete-branch.service.ts`, `transfer-main-and-delete-branch.service.ts` (tienda `KEY SHARE` al empezar, T26), `delete-store.service.ts`, `actions/delete-store.action.ts`, `force-close-abandoned-stores.service.ts`, `features/stores/constants/messages.ts`, el aviso previo de archivar sucursal (`get-branch-has-open-orders.action.ts` y su diálogo). **Sumados al implementar (revisión de la etapa 14b):** `features/stores/actions/get-branch-cash-blockers.action.ts` (nuevo; el aviso previo quedó como una acción hermana y `get-branch-has-open-orders.action.ts` no se tocó), `features/stores/components/delete-branch-dialog.tsx` (paso nuevo), `messages/*.json` (`errors.store.hasOpenCashShifts`, `errors.branch.hasOpenCashShifts`, `hasCashInRegisters`, `hasSupplierPayments` y cinco textos del diálogo) y, **pendientes de la corrección de la revisión 1**, `features/stores/actions/delete-branch.action.ts` y `transfer-main-and-delete-branch.action.ts` (revalidan la pantalla de cajas) | 14b | Bloqueos de S7, Q3 y cierre automático. **Cambia para todas las tiendas, sin la bandera:** archivar una sucursal toma la tienda `KEY SHARE`, usa `STOCK_TRANSACTION_OPTIONS` y archiva las cajas de la sucursal (ver "Lo que cambió al implementar") |
| Errores de bloqueo vencido (toda la app) | `features/global/utils/action-wrapper.ts`, `features/global/utils/lock-timeout-error.ts` (nuevo), `features/global/constants/transaction.constants.ts`, `messages/*.json` (`errors.cashRegisters.busy`, texto neutro) | 14b | Un bloqueo vencido (`55P03`) en **cualquier** acción responde "Hay otra operación en curso. Probá de nuevo en unos segundos." en vez del error genérico o del texto crudo de Postgres. Tarea agregada el 2026-11-13, aprobada por Horacio |
| Notificaciones | `features/notifications/constants/notification-display.constants.ts`, `utils/format-notification-message.ts` | 15 | Un tipo nuevo |
| Analíticas | `app/[locale]/(private)/stores/[subdomain]/analytics/page.tsx` | 17 | Botón "Balance" (la ruta nueva es de cajas) |
| Media | `features/global/actions/media/upload-media.action.ts`, `delete-media.action.ts` | 18 | Solo si falta el chequeo de acceso para `receipt` |
| Stock (solo comentario) | `features/stores/data/lock-branches-for-stock.data.ts` | 3 | Una línea de JSDoc que remite a la regla de cajas; se reusa `lockOpenBranchForStockData` sin cambiarla |

No se toca `isStockTracked` ni hay variables de entorno nuevas (la bandera es una constante, T23).

### 11.2 Otros ítems de la hoja de ruta
- **R-16 / D2:** este trabajo. Con P1 (c), el lanzamiento público sale **sin** caja visible; la caja se enciende después (sección 12). Conviene anotarlo en la hoja de ruta: el punto 3 de "Qué mueve las fechas" deja de mover el lanzamiento.
- **R-11:** se resuelve en la etapa 12 junto con S1 (probable causa: `use-pos-last-orders.ts` solo recarga cuando cambia la tienda). La recarga y el día argentino **no dependen de la bandera**: si el lanzamiento los necesita antes de que llegue la etapa 12, esas tareas (marcadas en `tasks.md`) se sacan como un PR chico propio. Sin turno (y en "Sin cajas"), el alcance sigue siendo **toda la tienda**, como hoy (requisitos §13.4): el PR chico no cambia qué órdenes se ven, solo desde qué medianoche y cuándo se recarga.
- **R-12 / D3:** se resuelve en la etapa 9: con turno, la sucursal del turno; sin turno, la última de esa persona. Lo de "sin turno" **no depende de la bandera** y también se puede sacar como PR chico si el lanzamiento lo necesita antes.
- **R-15:** los cobros por link de pago llegan por webhook: quedan "sin caja" sin cambios (camino 15 de 5.1).
- **D2:** puede marcarse resuelta con enlace a `planning/requirements.md` cuando Horacio lo decida.

---

## 12. Fechas: encaje con la hoja de ruta

**El lanzamiento no espera a cajas (P1 (c)).** Se construyen las 20 etapas de `tasks.md` en orden, una por vez, con la
bandera apagada. Cada etapa se mergea y despliega; ninguna tienda real ve nada hasta la etapa 20.

- **Estimación:** unos 37,5 días de trabajo (detalle por etapa al final de `tasks.md`; la revisión 2 sumó 3,5: la etapa 8
  partida en dos, el aporte sin turno y la corrida de los `dbtest` desde la etapa 3). Con unos 3 días por semana para
  cajas hasta el lanzamiento (el resto va a la beta y a lo que pide el lanzamiento: Link de pago, R-11, R-12) y 4 después:
  - del 11/11 al ~10/12 entran unos 12 días: las etapas 1 a 8a;
  - la 8b y la 9 caen en la ventana de cuidado y se mergean después del 18/12 (se pueden ir haciendo en su rama si queda
    tiempo durante la semana del lanzamiento);
  - el resto, unos 25 días, en las seis o siete semanas siguientes, con las fiestas en el medio.
  **Encendido estimado: primera quincena de febrero de 2027** (antes decía fines de enero).
  La base de pruebas (T28) ya existe y se usa desde la etapa 1; el plan ya la suponía lista en la etapa 3, así que los
  hitos no cambian (aplicarle la migración y correr el `dbtest` de la etapa 1 entra en el día de esa etapa). Partir la
  14 en 14a y 14b (revisión 3) tampoco cambia el total.
- **Ventana de cuidado alrededor del lanzamiento.** Las etapas que cambian caminos que usan todas las tiendas (aunque con
  la bandera apagada no cambien el resultado) son la 7 (venta y cobro), la 8a (cambios y reembolsos locales), la 8b
  (reembolsos de MP), la 9 (checkout, cola sin conexión y selector de sucursal del POS; hallazgo 3 de la revisión 2), la 11
  (diálogos del detalle), la 12 (últimas órdenes) la 14a (empleados e invitaciones) y la 14b (sucursales y cierre de tienda). Propuesta: no mergear ninguna
  de esas entre el ~10/12 y el ~18/12; si una no llega antes, espera a después del lanzamiento. Las demás (esquema,
  permisos ocultos, servidor de cajas, pantallas detrás de la bandera) se pueden mergear en cualquier momento.
- **Hitos de control** (para saber si se mueve la fecha de encendido, no la del lanzamiento): etapas 1 a 6 mergeadas el
  ~4/12; 7 y 8a antes del ~10/12 (si no llegan, después del 18/12); 8b y 9 después del 18/12; 10 a 14b a fines de enero;
  15 a 20 en la primera quincena de febrero.
- **Qué tiene que llegar al lanzamiento si no entra todo:** nada de cajas es requisito del lanzamiento (P1 (c)). Lo único
  que el lanzamiento puede necesitar antes son R-11 y R-12, que salen como PR chicos propios (11.2), fuera de la ventana.
- **Sin trabajo en paralelo en el mismo checkout** (hallazgo 9): las etapas comparten `messages/*.json` y
  `activity-log.constants.ts`, y el índice de git es compartido. Una etapa por vez; si alguna vez hace falta paralelo,
  con worktrees.
- **Cómo se prueba cada etapa con la bandera apagada:** en las tiendas de `CASH_REGISTERS_PREVIEW_STORE_IDS`. Desde la
  etapa 6, el modo se cambia desde la pantalla de cajas (nunca con SQL a mano); antes, las etapas no tienen pantalla. La
  base es la de producción: la tienda de prueba tiene que ser de Horacio, con empleados de prueba.

---

## 13. Fuera de alcance

- Ayuda para contar por billetes.
- Facturación con ARCA.
- Función completa de proveedores (el nombre libre se vincula después).
- Fiado y cuenta corriente.
- Comisiones de Mercado Pago en el resultado (S9).
- Navi sobre cajas.
- Reportes por cajero fuera de los filtros del balance.
- El ajuste "QR de MP confirmado tarde" (P6: se saca).
- Arreglar `insertInvitationAtomicData`, que no copia `can_approve_batch_adjustments` (hallazgo 4 de 2.1; acá solo se suman los permisos nuevos a las dos funciones).
- Cambiar la verificación del QR de MP del POS.
- Arreglar `StoreAdminSidebar` (código muerto, hallazgo 8 de 2.1).
- Impedir que se **envíe** una invitación al mail de alguien que ya es empleado activo de la tienda (T27: alcanza con que no se pueda aceptar).
- Auditar el posible cruce que ya existe entre archivar una sucursal (sucursal `FOR UPDATE` → inserts que piden la tienda) y el cierre automático (tienda `FOR UPDATE` → sucursales). T26 lo cierra de paso al tomar la tienda primero, pero no se revisa más allá de cajas.

---

## Cambios por revisión 1

Informe: `reviews/plan-review-1.md`. Decisiones del usuario: `planning/requirements.md` §13.3.

1. **Orden de bloqueos (bloqueante).** 4.0 reescrito: ningún camino de caja toma `FOR UPDATE` (T22); regla tienda → empleado → orden → sucursal → caja → turno → pago pendiente, antes de cualquier insert; tabla por camino con las claves foráneas; el cierre automático cierra turnos antes de tomar la tienda (T16); archivar sucursal toma la tienda `KEY SHARE` primero (T26); las bajas leen el turno sin bloquear, toman caja → turno y releen. Tests de orden escritos en 9.1, con los inserts.
2. **Valor por defecto de "Supervisar cajas" (bloqueante).** Lo resolvió el usuario con P5 (a) (cambió su primera respuesta, que era (b)): Encargado prendido, Empleado apagado; el rol es un preajuste. La diferencia con los Encargados que ya existen (columna en `false`) queda escrita y aceptada en la sección 7.
3. **Cierre ciego para dueño y supervisores (bloqueante).** Resuelto con Q1: no aplica a ellos, tampoco en su propio turno (4.4, 4.5, 6.1).
4. **`MP_REVERSAL` doble o ausente.** `CashShiftAdjustment.orderRefundId` único y helper `recordMpReversalAdjustmentData` con `ON CONFLICT DO NOTHING`, llamado en los pasos 1 y 2 del webhook, las tres ramas del paso 3 y "ya reembolsado" (4.11); filas 12a a 13b en 5.1; un test por orden de llegada.
5. **Cajas a medio construir en tiendas reales.** Bandera (4.18): constante con lista de tiendas de prueba, modo efectivo `DISABLED` fuera de ella, el servidor rechaza, pantallas y casillas ocultas.
6. **Apertura contra baja o quitar "Operar caja".** La apertura relee `store_employees` `FOR SHARE` adentro; la baja y la edición la toman `NO KEY UPDATE` (4.3, 4.12).
7. **Supervisor que no llega a Cajas; tarjeta de 24 h.** El hallazgo citaba `StoreAdminSidebar`, que está comentada; la barra que se usa es `StoreSideNav`. Guard de la página y entrada del menú: dueño, `can_manage_branches` o `can_supervise_cash_registers`, filtrada por `href`, también en el celular. Tarjeta en Cajas (dueño y supervisores) y en el inicio del dueño.
8. **Efectivo que no se puede retirar.** Resuelto con Q2: "Retirar efectivo" sin turno (4.17, T24); los errores de archivar dicen cómo resolverlo.
9. **Corte para el lanzamiento.** Resuelto con P1 (c): todo el alcance, en orden, detrás de la bandera; sección 12 y `tasks.md` reorganizados (20 etapas, una por vez, ventana de cuidado alrededor del lanzamiento, sin paralelo en el mismo checkout).
10. **Aviso por cambiar o anular pagos de turnos cerrados.** `LATE_ADJUSTMENT` en 4.9 y en las tareas de la etapa 8.
11. **Enganche de avisos.** `notifyCashEvent` se crea en la etapa 3 y cada etapa lo llama en su punto; la etapa 15 solo lo completa (4.13).
12. **Permisos de las lecturas.** Agregados en la sección 7 y en 4.2, 4.3, 4.7, 4.8 y 4.10.
13. **Mercado Pago en el conteo.** `CashShiftMethodTotal.mpVerified`; MP verificado no se declara; la transferencia por alias sin número sí (3.2, 4.0, 4.5).
14. **Un turno por persona por tienda.** Confirmado por el usuario (Q4, T19).
15. **Primer conteo del cierre ciego.** Se muestra en el detalle si difiere del final (6.3).
16. **Cerrar la tienda frente a S7.** Resuelto con Q3: solo exige no tener turnos abiertos; efectivo y pendientes quedan en la `metadata` del historial (4.12).
17. **Asignar un pendiente contra archivar.** Tienda → sucursal `KEY SHARE` → caja `SHARE` y relectura (4.8).
18. **Upsert de ajustes concurrente.** La tienda se bloquea siempre (`FOR UPDATE` o `NO KEY UPDATE`) (4.1).
19. **`isUniqueViolationOn` con el índice por expresión.** No se traduce; manda el chequeo bajo el advisory (3.4).
20. **Venta sin conexión con turno de otra sucursal.** Se vincula igual, sin aviso; escrito en 4.0 y en la sección 8.
21. **Baja de cuenta con turno abierto.** En 4.12 y en la sección 8.
22. **Sucursal recordada archivada.** Se valida al cargar (6.1).
23. **Pruebas manuales "por la base".** Reemplazadas: la pantalla de cajas pasa a la etapa 6, antes del POS, y el modo se cambia desde ahí en las tiendas de prueba.
24. **Cosas que no pide nadie.** Sacado el atajo `K` y sus tres archivos globales. Sacado `LATE_MP_CONFIRMATION`: P6 se resolvió quitando del alcance el ajuste "QR de MP confirmado tarde", sin tipo reservado ni camino. `CONFLICT` y `clientReferenceId` quedan (P2 (a)).
25. **`archivedAt`.** Renombrado a `deletedAt` en el modelo y los índices.

Además, por las respuestas del usuario: P3 (b) en 4.0, 4.9 y 6.2; P4 (a) con resultado discriminado en 4.14; P7 confirmado; las etapas se renumeraron (el panel de cajas pasó a la 5 y la 6, y se sumó la 20, "Encendido").

---

## Cambios por revisión 2

Informe: `reviews/plan-review-2.md`. Decisiones del usuario: `planning/requirements.md` §13.4.

1. **Aceptar una invitación siendo empleado activo (importante).** Se rechaza con `errors.employees.alreadyMember`, con la fila del empleado bloqueada (`lockStoreEmployeeByUserForCashData`) adentro de la transacción de hoy; una fila inactiva se reactiva como antes. En 2, 4.0 (bloqueo y tabla), 4.12, 5.2, 8, 9, 9.1, T27, 11.1 (fila propia, cambio para todas las tiendas) y la etapa 14.
2. **"Aporte del dueño" con la caja libre (importante).** "Aportar efectivo", simétrico de "Retirar efectivo" (4.17), que también usa `assignSupplierPaymentAction` con `contributeNow` cuando la caja está libre (4.8). El `CHECK` pasa a admitir `OWNER_WITHDRAWAL` y `OWNER_CONTRIBUTION` sin turno (3.4, 3.6). A diferencia del retiro, el aporte toma la sucursal antes de la caja, para que un archivado de la sucursal no se quede con una caja con plata. "Retiros entre turnos" pasa a "Movimientos entre turnos". Se sacó `CASH_SHIFT_REQUIRED_FOR_CONTRIBUTION`. Etapas 1, 5, 6 y 16.
3. **Etapa 9 fuera de la ventana de cuidado (importante).** Sumada a la ventana en la sección 12 (T31) y en `tasks.md`. Los hitos y la fecha de encendido se recalcularon.
4. **Leer el modo después de tomar la tienda.** Regla nueva en 4.0 y aplicada en 4.3, 4.16 y 4.17.
5. **Cosas de cajas visibles sin cajas.** La línea de caja de cada pago se oculta en `DISABLED` (6.2, 4.18); el POS no llama a `getMyCashShiftAction` sin la bandera y, si la primera carga falla, no muestra nada (6.1, 4.18, sección 8).
6. **Redacción del orden de bloqueos.** Punto 1 de "Por qué no hay ciclo" con los cinco caminos que toman la tienda `FOR UPDATE` (incluido `create-branch.service.ts:62`); 4.12 y 4.17 explican por qué el retiro no toma la sucursal; "ningún `FOR UPDATE`" aclarado como "sobre filas de cajas ni de `store_employees`" (4.0, T22); la cita pasó a `process-mp-refund.service.ts:185-200`.
7. **Últimas órdenes en "Sin cajas".** Resuelto por el usuario (§13.4): sin turno, toda la tienda como hoy, con el día argentino y la recarga; con turno, solo el turno (2, 5.2, 6.1, 9, 11.2, etapa 12).
8. **Sacar una tienda de la lista de prueba.** La fila de la sección 8 y la tarea de la etapa 20 piden cerrar turnos, retirar el efectivo y resolver los pendientes.
9. **Gastos fuera de caja en la tabla de bloqueos.** Filas nuevas en 4.0 (crear y anular), regla en 4.15, caso en la sección 8 y test de orden en 9.1 (etapa 18).
10. **Desborde de `Decimal(10, 2)`.** Todas las columnas de dinero de las tablas nuevas pasan a `Decimal(14, 2)`; los conteos y montos que salen de sumas se limitan con `CASH_AMOUNT_MAX` (3.2, 4.3, 4.5, 4.6, 4.17, T29).
11. **Etapas 3 a 5 sin base.** Resuelto por el usuario (§13.4): la base de pruebas con `TEST_DATABASE_URL` es requisito previo de la etapa 3 (T28). Desde la 3 los `dbtest` se corren; la estimación lo cuenta.
12. **Prueba manual que escribía en producción.** `notifyStaleCashShifts` recibe la hora y el umbral (4.13); el `dbtest` usa un umbral corto y la prueba manual deja un turno abierto de un día para el otro (etapa 15).
13. **Tamaño y dependencias.** La etapa 8 se partió en 8a (cambios, anulaciones y reembolsos locales) y 8b (Mercado Pago); la 13 depende además de la 10 y la 16, de la 12. Referencias actualizadas en 9 y 9.1.
14. **`CashRegister.isMain`.** Sacado del modelo, del índice, del relleno, de 4.0 (punto 5 y tabla), de 4.2 y de los tests (T30).

## Cambios por revisión 3

1. **Etapa 14 partida.** 14a (empleados: bajas, quitar "Operar caja" e invitaciones; depende de 4, y de 9 y 13 para la prueba manual) y 14b (sucursales y tienda: archivar, cerrar y cierre automático; depende de 5, y de 6 y 9 para la prueba manual), 1,25 días cada una; la 15 depende de 14a y 14b, la 16 de 14b, la 20 de las dos. La 5 no se parte. En `tasks.md`, 9, 9.1, 4.18, 5.2, 11.1 y 12.
2. **Base de pruebas.** Ya existe (Supabase en local, `127.0.0.1:54322`, `feature-pipeline.md` §4 y §5) y no es R-02. La etapa 1 le aplica la migración (leyendo que Prisma diga `127.0.0.1:54322`) y corre ahí su `dbtest`; si no conecta, `BLOQUEADO` pidiendo `start-test-db.ps1`. Fuera "~17/11", "si no está, la etapa 3 espera" y "sin elegir proveedor" (nota 11 de la revisión 2). Los hitos de 12 no cambian: ya suponían la base lista. En T28, 9, 10, 12 y `tasks.md` (reglas, etapas 1 y 3, supuestos).
3. **Dos aceptaciones de la misma persona a la vez.** `lockEmployeeAcceptanceAdvisoryData` (`employee_accept:<storeId>:<userId>`) antes del `SELECT` del empleado, con clave propia en lugar de `employee_limit:<storeId>`. En 4.0 (función, regla de orden, tabla y punto 4), 4.12, 8, 9, 9.1, T27 y la etapa 14a (tarea, test de orden, unitario y `dbtest`). `lockStoreEmployeeByUserForCashData` sigue en `cash-locks.data.ts` (no se movió a `features/employees/data/`, que era opcional).
4. **Invitación rechazada.** Pasa a `CANCELLED` en una sentencia aparte, después del `rollback`, con `cancelPendingStoreInvitationData` (nueva, condicionada a `PENDING` para no pisar un `ACCEPTED` de una aceptación doble); si falla, se registra y el invitado recibe igual `alreadyMember`. En 2, 4.0 (tabla), 4.12, 5.2, 8, 9, T27, 11.1 y la etapa 14a (`dbtest`, unitario y prueba manual 4, que antes era la 6 de la etapa 14).

## Cambios por revisión 4

Solo la etapa 16 (`reviews/plan-review-4.md`). Las cuatro decisiones de producto las tomó Arturo el 2026-11-15 y coinciden con las recomendaciones del informe.

1. **Anular el egreso de un pendiente pagado (hallazgo 1).** El pendiente vuelve a `PENDING` y el movimiento anulado se desvincula (✅ P2). En 4.7 (anular), 4.8, 4.0 (tabla), `cash-locks.data.ts` y 9.1.
2. **Quién marca pagado (hallazgo 2).** El turno abierto de la caja del pendiente; cajero de ese turno, dueño o supervisor (✅ P1). Error nuevo `SUPPLIER_PAYMENT_SHIFT_REQUIRED`. En 4.0 (tabla), 4.8 y §7.
3. **`recordedAfterReveal` y `reason` (hallazgo 3).** El egreso y el aporte leen `getCashShiftExpectedRevealedAtData` bajo el `SHARE` del turno; `reason` = el motivo o `SUPPLIER_PAYMENT_PAID_REASON`, y `buildSupplierContributionReason` para el aporte. En 4.8.
4. **"Sin cajas" (hallazgo 4).** Se rechaza toda asignación con la bandera prendida y el botón no aparece; corregir y cancelar siguen (✅ P3). En 4.0 (tabla), 4.8 (incluida la tabla por modo), 6.3 y 9.1.
5. **`SUPPLIER_PAYMENT_DIFFERENCE` (hallazgo 5).** Cuatro eventos nuevos, rama en el despacho, texto con diferencia, monto y proveedor, sin `LARGE_EXPENSE` (✅ P4). En 4.8, 4.13 y 11.1 (dos archivos de notificaciones de Arturo).
6. **Entradas, validaciones y lecturas (hallazgo 6).** Campos de corregir, límites, `lockSupplierPaymentData` ampliada, `getSupplierPaymentLockTargetsData`, `getOpenCashShiftIdOfRegisterData`, bloqueada por el plan, modo de bloqueo de la caja elegido antes de tomarla, permisos, `revalidatePath` y errores nuevos. En 4.8.
7. **Historial de actividad (hallazgo 7).** Cuatro acciones `CASH_SUPPLIER_PAYMENT_*` con su texto. En 4.8 y 11.1.
8. **Interfaz (hallazgo 8).** Qué va en el POS y qué en la pantalla de cajas, cómo llegan los pendientes y dónde van los "reservados". En 4.8, 6.1 y 6.3.
9. **Atajos del POS (hallazgo 9).** El POS apaga los atajos con cualquier diálogo de cajas abierto. En 4.8 (tarea de `tasks.md`) y 11.1 (zona de Horacio).
10. **Pendientes en el ticket (hallazgo 10).** Ya hecho en las etapas 12 y 15; sin tarea, queda como paso de prueba manual. En 4.8.
11. **`list-pending-supplier-payments` (hallazgo 11).** No se crea; la lista llega por `getMyCashShiftAction` y `listStoreCashRegistersData`. En 4.8 y §7.
12. **Tests y prueba manual (hallazgo 12).** Lista ampliada y orden de bloqueos con "corregir", la lectura del modo en los tres casos y la anulación de un egreso vinculado. En 9 y 9.1; la prueba manual en `tasks.md`.
13. **Nombres (hallazgo 13).** `data/` y `schemas/` además de `services/` y `actions/`; los códigos de error son los de `CASH_REGISTERS_ERROR_MESSAGES`. En 4.8.

## Cambios por revisión 5

Solo la etapa 16 (`reviews/plan-review-5.md`). P5 la decidió Arturo el 2026-11-17: opción (a), la que recomendaba el informe.

1. **Turno `CONFLICT` y "Pagar" (hallazgo 1).** `getOpenCashShiftIdOfRegisterData` lee solo `status = 'OPEN'` (nunca `STILL_OPEN_CASH_SHIFT_WHERE`); pagar revalida estricto bajo el `SHARE` (`status === 'OPEN'` y misma caja); "Pagar" solo en un turno del servidor y, en el cierre, solo en el POS; dos casos `CONFLICT` en el `dbtest`. En 4.0 (tabla), 4.8, 6.1, 8, 9 y 9.1.
2. **Anular con la caja archivada (hallazgo 2, ✅ P5).** `SUPPLIER_PAYMENT_REGISTER_ARCHIVED`, con `isCashRegisterArchivedData` antes de anular; sumado a `CASH_REGISTERS_ERROR_MESSAGES`; la carrera con un archivado simultáneo se acepta. En 4.0 (tabla), 4.7, 4.8, 8, 9, 9.1 y decisiones.
3. **Bandera en las cuatro acciones (hallazgo 3).** Asignar, corregir, pagar y cancelar empiezan con `isCashRegistersAvailable(storeId)` → `NOT_AVAILABLE`; la celda de la tabla por modo y la frase de §8 ya no se contradicen; 4.18 nombra las cuatro. En 4.8, 4.18 y 8.
4. **Prueba manual (hallazgo 4).** Precondición del cajero, paso 2 (Historial de actividad), sin la segunda frase del paso 7 y paso 8b (retirar el efectivo y recién entonces archivar). En `tasks.md`.
5. **"Pagar" en la tabla sin "Movimientos de caja" (hallazgo 5).** La página pasa `canRecordMovements` (en `CashRegistersScreenPermissions`) y la tabla lo exige. En 4.8, 6.3, 7 y `tasks.md`.
6. **`revalidatePath` al anular (hallazgo 6).** `void-cash-movement.action.ts` revalida la pantalla de cajas. En `tasks.md`.
7. **`FOR UPDATE` implícito (hallazgo 7).** Excepción anotada en 4.0, en T22 y en 9.1, y en el comentario de `unlinkCashMovementSupplierPaymentData` (`tasks.md`).
8. **Referencias y tareas chicas (hallazgo 8).** Citas corregidas (`create-cash-movement.service.ts:47-50` y `:52-53`); en `tasks.md`: JSDoc de `cash-locks.data.ts:45-49`, comentarios "sin emisor" de `cash-registers.constants.ts:36-41` y `dispatch-cash-alert.service.ts:52`, `HANDOFF.md:124`, `cashMovementDialogType`, `HALLAZGOS.md:345-349` y los textos de `es.json:4749` y `en.json:4745`.
9. **P5 (2026-11-17, Arturo).** ✅ (a): no se anula el egreso con la caja archivada. En decisiones técnicas ("Etapa 16 · P5"), 4.7 y 4.8.

---

## Lo que cambió al implementar

Etapa 1 (revisión `reviews/stage-1-code-review-1.md`):
- **Relleno de 3.6 punto 7 en tiendas cerradas.** El filtro mira solo `branches.deleted_at`, así que también creó "Caja principal" en sucursales activas de tiendas cerradas antes de que cerrar una tienda archivara sus sucursales (`archiveStoreBranchesData`): 5 cajas en 4 tiendas, contadas el 2026-11-10. No se corrige: esas cajas siguen el estado de su sucursal (sin turnos, `lastClosedCash = 0`), una tienda cerrada no se puede abrir ni ver, y cerrar una tienda tampoco archiva sus cajas (4.12), así que es el mismo estado que tendrá cualquier tienda que se cierre. Todo lo que lea cajas de una tienda pasa antes por el guard de acceso, que rechaza las tiendas cerradas.
- **`ensureMainCashRegisterData(storeId, branchId, tx?)`** toma los bloqueos con SQL en línea hasta que exista `cash-locks.data.ts` (etapa 3, que tiene la tarea de reemplazarlo), y además comprueba que la sucursal sea de esa tienda antes del advisory.
- **Ícono de `CASH_REGISTER_ALERT`** en `notification-display.constants.ts` ya en la etapa 1, no en la 15: `NOTIFICATION_DISPLAY` es un `Record<NotificationType, …>` y sin la entrada `tsc` falla en cuanto el enum tiene el valor nuevo.
- **`getCashRegistersPerBranchLimit`**, además de `hasReachedCashRegistersPerBranchLimit`, en `accountLimits.utils.ts` y su barril, como el resto de los límites.

Etapa 3 (revisión `reviews/stage-3-code-review-1.md`):
- **`features/cash-registers/data/open-cash-shift.data.ts` nuevo**, sin estar listado en `tasks.md`: el `insert` del turno no puede ir en `openCashShiftService` (regla "Prisma solo en `*.data.ts`"). Mismo patrón que `create-cash-register.data.ts` de la etapa 1 (sin lock propio; el llamador ya tiene lo que pide el orden de 4.0).
- **`ShiftMoneyLines` separa `CASH` de los demás métodos** (`cashCollected` / `cashRefundedFromDrawer` propios, en vez de una fila más en `otherMethodLines`): un reembolso en efectivo sale del cajón del turno que lo **procesa**, no del que cobró la venta original, así que no se puede sumar uniendo por `orderPaymentId` como los demás métodos. Fiel a la fórmula de "Esperado de efectivo" de 4.0.
- **`errors.cashRegisters.notAuthenticated`** en vez de reutilizar una clave de otra feature: mismo patrón que `features/sales/constants/messages.ts` (`errors.sale.notAuthenticated`, `errors.order.notAuthenticated`), `features/dashboard`, `features/billing`, etc. — cada feature define la suya.
- **`errors.cashRegisters.busy`** queda reservada sin un `P2010` real que la dispare: hoy ningún llamador de `STOCK_TRANSACTION_OPTIONS` con `SET LOCAL lock_timeout` de `features/sales` traduce ese error tampoco (confirmado por grep). Mismo hueco preexistente, no introducido por esta etapa.
- **Falta en la sección 11.1** (zonas de Arturo): `features/global/utils/action-wrapper.ts` no estaba en la tabla, y esta etapa le agregó la traducción de `cash_shifts_one_open_per_user_idx` a `CASH_SHIFT_ALREADY_OPEN` (spec §3.4). Es zona compartida real (archivo de toda la app, no es POS ni tienda pública): se agrega la fila que falta más abajo y se avisa a Arturo junto con `activity-log.constants.ts`.

Etapa 4 (revisión `reviews/stage-4-code-review-1.md`):
- **Archivos de `data/` y `utils/` nuevos sin estar listados uno por uno en `tasks.md`** (`get-cash-shift-lock-targets.data.ts`, `close-cash-shift.data.ts`, `cash-movement.data.ts`, `list-cash-supplier-names.data.ts`, `utils/requires-close-reason.ts`, `utils/build-cash-shift-method-totals.ts`): mismo criterio que `open-cash-shift.data.ts` de la etapa 3 — el `insert`/`update`/`findUnique` de Prisma no puede ir en el servicio ("Prisma solo en `*.data.ts`"), y `buildCashShiftMethodTotals` es el builder puro que comparten el cierre con conteo y el cierre sin conteo (evita duplicar las filas congeladas de `CashShiftMethodTotal` en dos lugares).
- **`lockCashShiftForCloseData(tx, shiftId)` nueva**, en vez de ensanchar `lockCashShiftData` con un tercer parámetro: el bloqueo que pide 4.0 para cerrar y revelar sigue siendo el mismo `FOR NO KEY UPDATE` sobre `cash_shifts`, pero esta función trae además `openingCountedCash`, `revealedCountedCash` y `expectedRevealedAt` en la misma consulta (evita una segunda lectura en `closeCashShiftService`/`revealCashShiftCloseService`). `lockCashShiftData` sigue siendo la que usan los caminos que solo necesitan los campos base (crear movimiento, con `SHARE`).
- **"Cerrar sin conteo" sí escribe `CashShiftMethodTotal`** (con `declared: null` en todas las filas, sin el movimiento de retiro): confirmado contra la fila de la tabla de bloqueos de 4.0, "Cierre sin conteo (4.5) | igual que cerrar, sin el egreso" — "igual que cerrar" incluye los totales congelados, que es lo único que un turno cerrado sin conteo tiene para mostrar después (no hay pantalla de cajas todavía, pero el balance de la etapa 17 los va a necesitar).
- **`revealCashShiftCloseAction` sin `schemas/reveal-cash-shift-close.schema.ts` propio**: `tasks.md` no lo lista entre los esquemas de la etapa (solo nombra `close-cash-shift`, `cash-movement` y `void-cash-movement`); el esquema de dos campos vive dentro del archivo de la acción, con una nota que remite al mismo patrón que va a usar `correctCashShiftCountAction` (etapa 13).

Etapa 5 (revisión `reviews/stage-5-code-review-1.md`):
- **`listStoreCashRegistersData` devuelve una lista plana** (`branchId`/`branchName` en cada fila), no agrupada "por sucursal": no hay pantalla todavía (etapa 6), y agrupar una lista plana por `branchId` en el cliente es trivial y no cambia ningún invariante del servidor. §4.2 "Listar" se lee como una descripción de qué datos trae cada fila, no como el formato de la respuesta.
- **`get-cash-register-lock-targets.data.ts` nuevo**, sin estar listado en `tasks.md`: resuelve `storeId`/`branchId` de una caja sin bloqueo (ambas columnas son inmutables desde que se crea), para que renombrar, archivar, retirar y aportar puedan correr `requireStoreAccessForAction` con la tienda correcta antes de que el servicio bloquee la caja. Mismo criterio que `open-cash-shift.data.ts` de la etapa 3 (Prisma solo en `*.data.ts`).
- **Crear, renombrar y archivar caja usan `fireLog` directo**, no `notifyCashEvent`: confirmado contra §4.13 ("Cada etapa que agrega un punto de **4.3 a 4.12** lo llama ahí mismo") — 4.2 queda explícitamente fuera de ese rango, igual que 4.1 (que también usa `fireLog` directo). `notifyCashEvent` sí se usa en retirar y aportar (4.17), porque esa sección lo pide en su propia línea "Efectos".
- **Ajustes (4.1) solo cuenta turnos `OPEN` cuando el modo pasa a `DISABLED`**: la tabla de bloqueos de 4.0 lista "cuenta turnos" sin condicional, pero es la misma elipsis que ya tiene la columna "store FOR UPDATE si pasa a DISABLED, si no NO KEY UPDATE" al principio de la misma fila; la validación real (`CASH_SETTINGS_OPEN_SHIFTS`) solo tiene sentido al pasar a "Sin cajas" (si contara siempre, cualquier guardado de `closeTolerance` con un turno abierto se rechazaría, lo que rompería el uso normal). Confirmado correcto; no afecta el test de orden de bloqueos de la etapa (`admin-lock-order.test.ts`), que ejercita el conteo solo en el escenario `DISABLED`.

Etapa 6 (revisión `reviews/stage-6-code-review-1.md`):
- **La página lee con una función de datos propia, no con `listStoreCashRegistersAction`.** `data/get-cash-registers-screen.data.ts` (nuevo) junta los ajustes, las sucursales activas, `listStoreCashRegistersData` y el nombre del cajero de cada turno abierto. El guard lo hace la página con `canSeeCashRegistersScreen` (dueño, `can_manage_branches` o `can_supervise_cash_registers`, y la bandera), que es más estricto que el de la acción (la acción no mira la bandera). Es el mismo patrón que la página hermana de Empleados (guard en la página y lectura directa de datos). `listStoreCashRegistersAction` queda sin llamador (hallazgo menor en `HALLAZGOS.md`).
- **`canSeeCashRegistersScreen(storeId, accessContext)`** (`utils/can-see-cash-registers-screen.ts`, nuevo): la única función que decide si se ve la pantalla y su entrada del menú. La usan el guard de la página, `StoreSideNav` y `StoreBottomNavRegistrar`. Sin id de tienda o sin contexto de acceso responde que no.
- **La red de seguridad de 4.2 (`ensureMainCashRegisterData`) corre durante el render de la página**, solo para las sucursales activas que no tienen ninguna caja activa, y solo después del guard (bandera incluida). Es la única escritura de un render en todo el trabajo: es idempotente, toma sus bloqueos en el orden de 4.0 (tienda → sucursal → advisory → insert) y, si falla, la sucursal se muestra sin cajas en vez de romper la pantalla. Se acepta porque 4.2 la pide "en la pantalla de cajas".
- **Más archivos de navegación que los cuatro del plan** (zona de Arturo): se sumaron a la fila de 11.1. Cada uno es necesario: la bandera es por tienda y el permiso es del que mira, y ni `StoreSideNav` ni el registrador del menú del celular recibían esos datos.
- **`getSubNavButtons` solo arma la entrada "Cajas" si recibe la etiqueta `cashRegisters`** (opcional en `SubNavLabels`), para que `StoreAdminSidebar` (código muerto, hallazgo 8 de 2.1) nunca la muestre sin filtrar. La entrada va después de Empleados (índice 3), así que los filtros por índice 1 (Sucursales) y 2 (Empleados) de `store-side-nav.tsx` no se corren.
- **`errors.required` nueva, en la raíz de `errors`** (`messages/es.json` y `en.json`): los esquemas de cajas de las etapas 3 a 5 la usaban y no existía. No es solo de cajas: también la usaban `features/sales/schemas/order-management.schema.ts` y `update-order-fulfillment.schema.ts` desde antes, así que en esos formularios de ventas el campo vacío ahora muestra "Este campo es obligatorio." en vez de la clave cruda. No había otra clave genérica de "obligatorio" para reusar: las demás son propias de cada campo.
- **Piezas de interfaz que el plan no nombraba:** `cash-register-list-column-header.tsx` y `cash-registers-list-skeleton.tsx` (el encabezado lo comparten la tabla y el esqueleto), `constants/cash-registers-table.constants.ts` (grilla, variantes de `Badge`, orden de los modos), `utils/format-shift-opened-at.ts` (fecha con la zona fija, mismo criterio que `formatOrderDate`) y `cashRegisterFormSchema` en `schemas/cash-register.schema.ts` (los campos del diálogo de crear y renombrar).
- **Quien solo supervisa ve el modo como un `Badge`** en el lugar del panel de configuración (6.3 solo decía que no ve los botones de configurar).
- **Lo que queda de 6.3 para otras etapas, como ya decía `tasks.md`:** cerrar un turno ajeno, la tarjeta de turnos de más de 24 h y la pestaña "Historial de turnos" (etapa 13). La pantalla de esta etapa no los tiene.
- **`revalidatePath` de la pantalla (4.1), agregado en la corrección de la revisión 1:** las ocho acciones que cambian lo que la pantalla muestra (ajustes, crear, renombrar, archivar, retirar, aportar, abrir turno y cerrar turno) llaman a `revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page')` después del servicio y antes de responder. La constante está en `features/cash-registers/constants/cash-registers-routes.constants.ts` y es el patrón del archivo de la ruta con sus `[param]` (`/[locale]/(private)/stores/[subdomain]/operations/cash-registers`), siempre con el tipo `'page'` (trampa de `agent-os/refactor-log.md` §7). El `router.refresh()` de la pantalla se queda. No revalidan: los movimientos de un turno abierto (crear y anular) ni el "revelar" del cierre ciego, porque la pantalla no muestra nada que cambien; tampoco los cierres automáticos de turno (`auto-close-cash-shift.service.ts`), que no pasan por una acción de cajas (queda para la etapa que los conecta). Cuando la etapa 13 agregue `shifts/[shiftId]`, esa ruta necesita su propio patrón: el tipo `'page'` no alcanza a las rutas hijas.
- **Panel de ajustes, también en la corrección de la revisión 1:** el formulario toma los ajustes nuevos que llegan por un refresco (otra persona los guardó) si no tiene cambios sin guardar; si los tiene, no los pisa. El umbral de gasto grande tiene mínimo 0,01 en el campo, igual que el servidor (`moreThan(0)` con hasta dos decimales en `store-cash-settings.schema.ts`); vacío sigue siendo "apagado".

Etapa 7 (revisión `reviews/stage-7-code-review-1.md`):
- **Las claves de error de turno viven en `errors.cashRegisters.*`** (`shiftRequired`, `shiftRequiredForCash`, `shiftOtherBranch`, `shiftChanged`, definidas en `features/cash-registers/constants/messages.ts`), no en `errors.order.*` ni en `features/sales/constants/messages.ts`. Revisado contra `classify-sync-error.ts`: el prefijo `errors.order.` manda a "revisión" y cualquier otro a "reintentar", pero la cola sin conexión nunca recibe estos errores (con `offlineQueuedAt` el resolver no lanza: un turno desconocido o faltante es un aviso). Solo los ven las ventas en línea, que se muestran con un `toast`. Se deja así: es el mismo patrón que el resto de las claves de la feature (cada feature define las suyas) y evita que una venta sin conexión que algún día reciba un error de turno quede en "revisión" sin salida.
- **`cashShiftId` ausente (`undefined`) no se compara** con el turno abierto del servidor; `null` y un id sí. No abre ningún hueco: el servidor decide el turno (T3), la sucursal se compara siempre y `REQUIRED` rechaza igual. Solo se pierde el aviso de pantalla vieja (`CASH_SHIFT_CHANGED`) para un cliente que no manda el campo. La etapa 9 hace que el POS lo mande siempre (id o `null`).
- **El cobro posterior (`COUNTER`) y la venta no leen el modo si la tienda está fuera de la bandera**: el llamador chequea `isCashRegistersAvailable(storeId)` antes de `getStoreCashSettingsData`, para no sumar una consulta a las tiendas reales. `getStoreCashSettingsData` sigue aplicando la bandera, así que el resultado es el mismo.
- **`CashLateAdjustmentEvent`** (`kind: 'LATE_ADJUSTMENT'`) sumado a `CashEvent`; `notifyCashEvent` lo recibe sin hacer nada hasta la etapa 15 (no hay acción de actividad para él y la fila del ajuste ya es el registro). La etapa 8a lo reutiliza para cambios y anulaciones.
- **`sumPaymentsByMethod`** (`features/cash-registers/utils/sum-payments-by-method.ts`, nuevo, sin estar listado en `tasks.md`): agrupa los pagos de la venta por método y `customKey` para las filas del ajuste `LATE_OFFLINE_SALE`.

Etapa 8a (revisión `reviews/stage-8a-code-review-1.md`):
- **`getRefundCashCheckAction` suma `source?: 'REFUND' | 'CANCEL'`** (por defecto `REFUND`): 4.10 dice "el mismo permiso que el diálogo que la usa" y hay dos diálogos con permisos distintos (`can_process_refunds` / `can_update_orders`).
- **`lockShiftForPaymentChange` y `resolveRefundCashSource` son servicios de `cash-registers`** que llaman las ventas; `void-order-payment.data.ts` (que ya orquestaba la transacción entera) importa el primero. Es una excepción de capas aceptada: el bloqueo del turno tiene que ir entre el chequeo de la orden y la primera escritura, adentro de esa función.
- **`SET LOCAL lock_timeout = '10s'` solo en el cobro posterior** (el hallazgo abierto de la etapa 7). Cambiar, anular, reembolsar y cancelar quedan acotados por el `timeout` de 20 s de `STOCK_TRANSACTION_OPTIONS`; el único bloqueo nuevo que pueden esperar es el del turno `SHARE`, que solo choca con un cierre.
- **Anular un movimiento de un turno cerrado ahora rechaza con `FORBIDDEN` (no `SHIFT_NOT_OPEN`) a quien no supervisa**, como pide 4.7.
- **Hasta la etapa 11 los diálogos de reembolso y de cancelar con seña no mandan `cashSource`:** en una tienda con la bandera y modo distinto de "Sin cajas" (hoy solo las de prueba) reembolsar o devolver la seña da "Elegí de dónde sale el dinero". Con la bandera apagada o "Sin cajas" nada cambia.

Etapa 8b (revisión `reviews/stage-8b-code-review-1.md`):
- **Una sola llamada al helper en el paso 3 de Lanzate**, sobre `target.id`, después de decidir la fila (reserva cerrada, fila del webhook adoptada o reserva que ya estaba `SUCCEEDED`), en vez de una llamada por rama como sugería la tabla de 4.11. Cubre las tres ramas y es idempotente.
- **El helper ignora los reembolsos que no están en `SUCCEEDED`** (`PENDING`, `FAILED`): el spec no lo dice, pero ninguna transición a `SUCCEEDED` queda sin llamarlo (todas lo llaman en la misma transacción, después de escribir el estado), así que no se pierde ningún ajuste.
- **Sin `SET LOCAL lock_timeout` en los caminos de MP.** Ahí la plata ya se movió (o el webhook ya la reportó): vencer a los 10 s y revertir dejaría la reserva en `PENDING` o haría reintentar al webhook. Los acota el `timeout` de 20 s de `STOCK_TRANSACTION_OPTIONS`; el único bloqueo nuevo (turno `SHARE`) solo choca con un cierre.
- **Turno en `CONFLICT`:** el helper solo escribe si el turno está `CLOSED`; con `CONFLICT` (aperturas sin conexión que chocaron, etapa 19) no escribe nada. La etapa 19 tiene que decidir qué pasa con un reembolso de MP de un turno `CONFLICT` cuando después se cierra.
- **`RecordMpReversalAdjustmentResult`** (`{ wrote, shiftId }`) en `types/cash-registers.types.ts`; `notifyReversalAdjustment` es una función local de `process-mp-refund.service.ts` (el aviso `LATE_ADJUSTMENT` con `actorUserId: null`, después del commit).

Etapa 9 (decisiones de Horacio al arrancar la etapa, 2026-11-12, y lo que cambió al implementar; revisiones `reviews/stage-9-code-review-1.md` y `-2.md`):
- **`isOwner` en `GetMyCashShiftResult`** (decisión de Horacio): `getMyCashShiftAction` lo devuelve (ya lo calculaba `getCashActorContext`). El estado "Para vender, abrí una caja" se muestra a **todo el que no es dueño** en "Obligatorio" sin turno, también a un supervisor que no es dueño: el servidor exime solo al dueño (`resolve-payment-cash-shift.service.ts`, rama `REQUIRED`). Se usa `isOwner`, no `isSupervisor`. El dueño vende y el aviso que ve es el "Sin turno" + "Abrir caja" de la barra (no hay un segundo aviso aparte).
- **`CASH_SHIFT_OTHER_BRANCH` se trata como `CASH_SHIFT_CHANGED`** (decisión de Horacio): recarga el turno y avisa con el `toast` del error. `PosOrderErrorAction` suma `reloadCashShift` (cambio y otra sucursal) y `openCashShift` (`CASH_SHIFT_REQUIRED`). Con `openCashShift` el checkout se cierra (sus valores quedan, no se llama a `reset`), se recarga el turno (la pantalla puede seguir mostrando un turno que un supervisor cerró) y se abre el diálogo de apertura: dos diálogos modales apilados se pelean el foco.
- **`PosCashShiftProvider`** (decisión de Horacio): el contexto vive en `features/cash-registers/context/pos-cash-shift-context.tsx` y se lee con `usePosCashShift` (`hooks/use-pos-cash-shift.ts`); `useMyCashShift` corre adentro, una sola vez. Se monta en `pos-page-content.tsx`: `PosPageContentBody` ahora envuelve al cuerpo de siempre (`PosPageContentInner`) con el proveedor, así `pos-page.tsx` no cambia. Además del turno, el contexto guarda si el diálogo de apertura está abierto, porque lo abren la barra, el estado obligatorio y el checkout; el diálogo se monta una vez, en `pos-page-content.tsx`.
- **`cashShiftId` y la cola sin conexión:** si una recarga del turno falla (por ejemplo, la red se cortó), el hook conserva la última respuesta y la venta sin conexión se encola con ese turno. **Un POS que arranca sin conexión** no conoce el turno y encola con `cashShiftId: null` (decisión de Horacio: no se resuelve en esta etapa; anotado en `HALLAZGOS.md` para la etapa 19).
- **Barra con error de recarga:** `Badge` `danger` "No se pudo cargar la caja" y un botón "Reintentar", en vez de `ErrorState` `compact`: el `ErrorState` tiene ícono, título y botón en columna y no entra en la barra de una línea (la del blueprint o `PosHeader`).
- **Barra con turno:** "Caja principal · desde 12/11, 09:12" con `formatShiftOpenedAt` (la función que ya usa la pantalla de cajas, con la zona fija), no solo la hora: un turno puede venir de otro día. El badge todavía no abre nada: el panel del turno llega con la etapa 10.
- **Sin "Operar caja":** la barra muestra "Sin turno" sin el botón "Abrir caja" (el servidor lo rechazaría), y el estado obligatorio muestra "no tenés permiso para abrir una caja, pedíselo al dueño" sin botón.
- **Diálogo de apertura:** `SelectField` no admite opciones deshabilitadas y es un componente global; en vez de tocarlo, el desplegable de caja trae solo las libres y las que están en uso o bloqueadas por el plan se listan debajo, cada una con su explicación. El motivo obligatorio cuando el conteo difiere se chequea al confirmar contra el `lastClosedCash` que leyó la pantalla (no es un campo del formulario); el servidor vuelve a chequear contra el real. Si el servidor responde que la caja está en uso, no disponible o que falta el motivo (el esperado cambió), la lista de cajas se recarga; si responde que la persona ya tiene un turno abierto (otra pestaña), se recarga el turno y se cierra el diálogo. Esquema de formulario nuevo: `openCashShiftFormSchema`, en `schemas/open-cash-shift.schema.ts`. Las sucursales del diálogo salen de `usePosBranches`, que el POS solo llama dentro de la bandera.
- **Elección de sucursal (`pickPosBranch`, `features/sales/utils/pos-branch-memory.ts`):** orden turno → la que ya está elegida en la pantalla → la recordada → la principal → la primera, cada una solo si está entre las sucursales activas que carga el selector. "La ya elegida" no estaba en el plan: el selector se remonta al entrar y salir de pantalla completa, y sin ese paso volvía a la principal (hoy pasa) o dependía de que `localStorage` funcione. La carrera entre la carga de sucursales y la del turno se resuelve en los dos órdenes: si el turno llega antes, la carga de sucursales lo lee de una `ref`; si llega después, un efecto fija su sucursal. La sucursal recordada se guarda al elegirla a mano y al abrir un turno. Si la sucursal del turno no está entre las activas, el selector no se bloquea (no se puede vender igual: el servidor rechaza).
- **"Cobrar" en "Obligatorio" sin turno** (para quien no es dueño) abre el diálogo de apertura en vez del checkout; el estado obligatorio ya tapa el carrito, pero el carrito pudo haberse armado antes de que el turno se cerrara.
- **`classifySyncError`**: confirmado sin cambios. Las claves `errors.cashRegisters.*` no empiezan con `errors.order.`, `errors.store.` ni `errors.branch.` (`shiftOtherBranch` es `errors.cashRegisters.shiftOtherBranch`) ni coinciden con las expresiones de stock o variantes, así que caen en "reintentar". El test lo escribe el tester.
- **Corrección de la revisión 1** (`reviews/stage-9-code-review-2.md`): el contexto expone `requestOpenDialog`, que abre el diálogo de apertura solo con "Operar caja" y si no avisa con `requiredState.noPermission` (lo usan "Cobrar" y `CASH_SHIFT_REQUIRED`); `refresh` devuelve la respuesta nueva, y si después de un `CASH_SHIFT_CHANGED` u otra sucursal la venta queda bloqueada (`isCashShiftSaleBlocked`, `utils/is-cash-shift-sale-blocked.ts`) se sigue el mismo camino que `CASH_SHIFT_REQUIRED`; con la venta bloqueada el lector de códigos no agrega y avisa (`store.sales.pos.scanBlockedByCashShift`); las sucursales del diálogo salen de `usePosBranchesState` (nuevo, en `use-pos-branches.ts`, que informa `loading`/`ready`/`error` y permite reintentar; `usePosBranches` del checkout lo envuelve y ahora vacía la lista al cambiar de tienda y atrapa el rechazo de la carga). La lista se sigue pidiendo dos veces con la bandera (selector y diálogo).

Etapa 10 (implementación, 2026-11-12; revisión `reviews/stage-10-code-review-1.md`, `CON OBSERVACIONES`):
- **`getMyCashShiftAction` manda dos datos más:** `settings.closeTolerance` (el paso 3 pide motivo con `requiresCloseReason`, y no es una suma: también lo recibe el cajero con cierre ciego) y `canRecordMovements` (muestra "Ingreso/Egreso" y "Anular"). En el tipo quedan opcionales para no romper los tests que arman `GetMyCashShiftResult` a mano; la acción los manda siempre y el cliente lee la tolerancia ausente como 0 (el servidor decide igual).
- **Cada movimiento del resumen trae `supplierName`, `recordedAfterReveal` y `voidReason`** (`get-cash-shift-summary.data.ts`), para la lista: proveedor, "registrado al cierre" y por qué se anuló. Son opcionales en `CashShiftMovementRow`: las respuestas de crear y anular no los traen.
- **`PosCashShiftDialogsProvider`** (`context/pos-cash-shift-dialogs-context.tsx`, se lee con `usePosCashShiftDialogs`): guarda si están abiertos el panel, el diálogo de cierre y el de movimiento. Va adentro de `PosCashShiftProvider` y aparte de su contexto, para no cambiar la forma de `PosCashShiftContextValue` (la arman a mano los tests de la etapa 9). Fuera del proveedor responde "todo cerrado" y no abre nada. El panel y los dos diálogos se montan una vez en `pos-page-content.tsx`, no en la barra. "Ingreso/Egreso" y "Cerrar caja" del panel cierran el panel y abren su diálogo (un diálogo dentro del panel se desmontaría con él, `refactor-log.md` §7).
- **Paso 1 del cierre ("atajo a movimientos"):** muestra los movimientos del turno y los pagos pendientes a proveedor, con "Ingreso" y "Egreso", que abren el diálogo de movimiento anidado (`nested`) sobre el de cierre, sin cerrarlo. Anular también abre su diálogo anidado. El paso 1 se monta fuera del `<form>` del cierre, para que el `submit` de esos diálogos no llegue al del cierre a través del portal (hallazgo 5 de la revisión 1).
- **Cierre ciego:** pasar del paso 2 al 3 llama a `revealCashShiftCloseAction` cada vez (el servidor guarda solo el primer conteo; las veces siguientes solo lee el esperado actual, así que un movimiento cargado después de volver cuenta). La diferencia del paso 3 se calcula en la pantalla con el conteo actual, no con la `difference` de la respuesta (que es la del primer conteo). Si al cerrar el servidor responde `CASH_SHIFT_CLOSE_REASON_REQUIRED` (el esperado se movió), vuelve al paso 3, relee el esperado y pide el motivo.
- ✅ **Declarados del cajero con cierre ciego** (decisión de Horacio, opción (b), 2026-11-12): `applyBlindVisibility` le manda `paidMethods` (tipo `ShiftPaidMethod`: método, `customKey`, etiqueta, `mpVerified`, sin montos; copia solo esos cuatro campos de `expected.otherMethods`). En el paso 2 declara opcionalmente cada método que no es efectivo ni MP verificado, sin "Esperado: …" debajo; el MP verificado dice "verificado por MP" sin monto (`count.mpVerifiedBlind`). En el formulario, `CloseCashShiftDeclaredFormLine.expected` pasa a `number | null` (null para el cajero ciego). Quien ve el esperado sigue igual. Hallazgo cerrado en `HALLAZGOS.md`.
- **Paso 5 sin "Imprimir ticket" ni "Se mandó por mail a …":** la ruta del ticket llega con la etapa 12 y el mail con la 15; no existen todavía.
- **Autocompletado de proveedor como sugerencias debajo del campo** (`cash-supplier-name-field.tsx`), no en un `Popover`: el campo vive en un diálogo que en el celular es una hoja inferior. Pide a `listCashSupplierNamesAction` 250 ms después de la última tecla.
- **"Anular" se muestra solo con `canRecordMovements`** (§7: registrar y anular movimientos del turno propio). El servidor exige lo mismo: en un turno abierto, `void-cash-movement.service.ts` deja anular al dueño, al supervisor o al cajero del turno con `canRecordMovements` (hallazgo 1 de `reviews/stage-10-code-review-1.md`, corregido).
- **Piezas que el plan no nombraba:** `void-cash-movement-dialog.tsx`, `cash-supplier-name-field.tsx`, `hooks/use-pos-cash-shift-dialogs.ts`, los esquemas de formulario `cashMovementFormSchema`, `closeCashShiftFormSchema` y `voidCashMovementFormSchema` (en los archivos de esquema que ya existían, mismo criterio que `openCashShiftFormSchema`), y en `constants/cash-registers.constants.ts` `RECORDABLE_MOVEMENT_CATEGORIES_BY_TYPE` (las categorías sin el retiro de cierre) y `SUPPLIER_MOVEMENT_CATEGORIES`. Las etiquetas de categorías y tipos (`store.cashRegisters.categories.*`, `.movementTypes.*`) no existían.
- **Arreglo de la revisión 2 de la etapa 9** (aprobado por Horacio): `requestOpenDialog` sin ninguna respuesta conocida no hace nada; ante `CASH_SHIFT_REQUIRED` el checkout recarga el turno y recién cierra y pide abrir caja si la recarga falló o la venta sigue bloqueada. Si la recarga muestra un turno ya abierto (otra pestaña), el checkout queda abierto y el próximo intento lleva ese turno.
- ✅ **El retiro del paso 4 no tiene tope en el campo** (decisión de Horacio, opción (b), 2026-11-12; hallazgo 2 de `reviews/stage-10-tests-1.md`): `close-step-withdrawal.tsx` ya no pasa `max={countedCash}` al `NumberField`, que recortaba el valor al conteo al salir del campo. Un retiro mayor al conteo queda como se escribió, con "No podés retirar más de lo que contaste." y el error del esquema a la vista, y "Cerrar caja" no envía (`closeCashShiftFormSchema`, `not-above-counted`) hasta que se corrija. El servidor no cambia (`WITHDRAWAL_EXCEEDS_COUNT`).
- **El `<form>` del cierre lleva `noValidate`, y un campo con error se revalida al cambiar** (hallazgo 1, bloqueante, de `reviews/stage-10-tests-2.md`): el `NumberField` global marca su input como inválido para el navegador (`setCustomValidity`, `validationBehavior` nativo de react-aria) mientras el campo tiene un error de RHF. Como los pasos validan con `trigger` y no con `handleSubmit`, RHF no revalidaba al cambiar el valor, el error seguía y el navegador cancelaba el envío antes de `onSubmit` (conteo vacío en el paso 2, retiro mayor al conteo en el paso 4, `WITHDRAWAL_EXCEEDS_COUNT` del servidor). Ahora el navegador no valida ese formulario, y `use-close-cash-shift.ts` se suscribe a los cambios (`subscribe`) y, si el campo cambiado tiene error, lo revalida con `trigger(campo)`: el error se va apenas el valor es válido, y sigue si no lo es. No se tocó `number-field.tsx`. Los demás formularios de cajas con `NumberField` (`cash-movement-dialog`, `open-cash-shift-dialog`, `register-cash-between-shifts-dialog`, `cash-settings-panel`) validan con `handleSubmit`: después del primer envío RHF revalida al cambiar (`reValidateMode: 'onChange'`), incluso el error puesto con `setError`, así que no se traban. `void-cash-movement-dialog` no tiene `NumberField`.

Etapa 11 (implementación, 2026-11-13; revisión `reviews/stage-11-code-review-1.md`):
- **El contexto de caja del que mira sale de una acción propia, `getOrderDetailCashContextAction`** (`features/sales/actions/get-order-detail-cash-context.action.ts`, nueva), que lee `getOrderDetailCashContextData` (nueva, en `get-order-detail.data.ts`, con `cache` por pedido) y le suma `isOwner` e `isSupervisor` con `getCashActorContext`. No se metió en `getOrderDetailAction`: la llaman doce componentes de la página y solo dos (pagos y acciones) lo necesitan. Si la acción falla, los dos usan `ORDER_DETAIL_NO_CASH_CONTEXT` (como "Sin cajas"): el servidor sigue decidiendo todo.
- **Qué lee y cuándo:** fuera de la bandera, ninguna consulta de cajas (modo `DISABLED`). Con la bandera, el modo; y solo si no es `DISABLED`, el turno abierto del que mira. El turno de cada pago (caja, cajero, estado, apertura) se lee **en cualquier modo**, solo si algún pago de la orden tiene `cashShiftId`, porque el servidor aplica R6 a todo pago con turno sin mirar el modo (`lock-shift-for-payment-change.service.ts`). En una tienda que nunca tuvo cajas no hay pagos con turno: cero consultas. `getOrderDetailData` y lo que reciben los comprobantes no cambian.
- **R6 en el cliente** (`getPaymentShiftAccess`, `features/sales/utils/order-detail-cash.ts`, nuevo): turno abierto → "Cambiar método" y "Anular" solo para su cajero o un supervisor; turno cerrado (también `CONFLICT`, como el servidor) → solo supervisor, con motivo y el aviso "Se registra como ajuste del turno de X del 10/11, 09:12" (la fecha sale de `formatShiftOpenedAt`, con hora). Un pago sin turno, o cuyo turno no se encontró, sigue como hoy. Se aplica también en "Sin cajas" si el pago tiene turno (una tienda de prueba que pasó a "Sin cajas" con turnos cerrados): sin eso se mostrarían botones que el servidor rechaza. La línea "Caja · turno de X" / "Sin caja", en cambio, solo con un modo distinto de `DISABLED` y solo en pagos `CAPTURED` (un link de MP sin pagar o un pago anulado no la muestran). ✅ Decidido por Horacio (2026-11-13, pregunta 1 de `reviews/stage-11-tests-1.md` y menor 3 de `reviews/stage-11-code-review-1.md`).
- **Anular con turno cerrado:** `VoidPaymentReasonDialog` (nuevo) con motivo obligatorio (`voidOrderPaymentReasonSchema`, nuevo); sin turno cerrado sigue el `ConfirmDialog` de siempre. Cambiar método con turno cerrado usa `changeOrderPaymentMethodWithReasonSchema` (nuevo: el mismo esquema con el motivo obligatorio). El aviso va en `ClosedShiftAdjustmentNotice` (nuevo), compartido por los dos diálogos.
- **Medio del reembolso y de la seña:** `RefundCashSourceField` (nuevo, `ToggleGroup`), usado por el reembolso a mano y por cancelar con seña cuando se elige "Devolver". El reembolso por Mercado Pago no lo muestra (§4.10). En "Sin cajas" no se muestra ni se manda `cashSource` (el servidor lo ignora igual). **Empieza en** "Efectivo de la caja" solo si el que mira tiene turno abierto y lo que queda por devolver se cobró en efectivo; si no, en "Fuera de la caja" (`pickDefaultRefundCashSource`). El plan no decía con qué opción arranca; se puede cambiar antes de confirmar. ✅ Aprobado por Horacio (2026-11-13). Sin turno, "Efectivo de la caja" deshabilitada con "Abrí una caja para devolver efectivo." salvo para el dueño, que ve "Queda sin caja." al elegirla (el supervisor que no es dueño también queda deshabilitado: el servidor solo exime al dueño).
- **Aviso R4:** `useRefundCashCheck` (nuevo, `features/sales/hooks/`) pregunta a `getRefundCashCheckAction` 300 ms después de que el monto deja de cambiar, solo con "Efectivo de la caja" y turno abierto, con `source: 'CANCEL'` en la seña. Si falla, no muestra aviso.
- **"Registrar pago" en "Obligatorio" sin turno (no dueño):** `SelectField` no admite opciones deshabilitadas (igual que en la etapa 9), así que "Efectivo" se saca de la lista y el campo explica "Efectivo no disponible: abrí una caja para cobrar en efectivo."; el método arranca en el primero que queda. Mismo criterio que el servidor: solo el dueño queda exento.
- **Archivos fuera de los seis de la tarea**, todos de ventas: `order-detail-actions-fetcher.tsx` y `order-detail-actions-card.tsx` (el reembolso y la cancelación viven ahí, no en la lista de pagos), `order-management.schema.ts` y `order-management.types.ts` (los dos esquemas nuevos), y los nuevos de arriba más `constants/order-detail-cash.constants.ts`. Ninguno de zona ajena. Las props nuevas de los componentes son opcionales y por defecto "Sin cajas".
- **Textos:** `orders.refund.cashSource.*` (§6.4) y `orders.detail.cash.*` (línea de cada pago, aviso de ajuste, motivo, efectivo no disponible).

Etapa 14a (revisión `reviews/stage-14a-code-review-1.md`):
- **Los tres bloqueos de empleados ya existían** en `cash-locks.data.ts` desde la etapa 3 (`lockStoreEmployeeForCashData`, `lockEmployeeAcceptanceAdvisoryData`, `lockStoreEmployeeByUserForCashData`): esta etapa no tocó ese archivo, solo los usa.
- **`getOpenCashShiftIdOfUserData(tx, storeId, userId)`** nueva en `features/cash-registers/data/get-open-cash-shift-id-of-user.data.ts` (consulta suelta, un archivo por función), sin estar listada en `tasks.md`: es la lectura sin bloqueo del turno abierto de la persona (4.0, punto 6). Mismo criterio que las etapas 3 y 4 (Prisma solo en `*.data.ts`).
- **`leaveStoreService(employeeId, storeId, userId)`** nueva en `employee-management.service.ts`: es el "servicio nuevo con la transacción" de 4.12. Quitar y renunciar comparten una sola función interna (`deactivateEmployeeClosingShift`); el mail, las invitaciones y el historial de la renuncia siguen en la acción, como antes.
- **`CashShiftAutoClosedEvent`** (`kind: 'SHIFT_AUTO_CLOSED'`) sumado a `CashEvent`. Hasta la etapa 15, `notifyCashEvent` lo anota en el historial con la misma acción que un cierre con conteo (`CASH_SHIFT_CLOSED`) y `metadata: { closeKind, cashierUserId }`; no hay una acción de actividad propia.
- **Las transacciones de empleados usan `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS`**, como pide 4.0 para todas las filas de su tabla. Vale para **todas las tiendas**, con o sin cajas: quitar, renunciar, editar permisos y aceptar una invitación pasan de 5 s a 20 s de tiempo máximo de transacción (y de 2 s a 5 s de espera por una conexión). El `lock_timeout` no cambia nada en la práctica: `lib/prisma.ts` ya pone 10 s en toda conexión.
- **Lo que cambia en una tienda sin cajas, además de eso:** (1) quitar, renunciar y editar toman la tienda `KEY SHARE` y la fila del empleado `NO KEY UPDATE`, así que esperan (hasta 10 s) si en ese momento se está cerrando la tienda, creando una sucursal o cambiando la sucursal principal, que toman la tienda `FOR UPDATE`; (2) quitar y renunciar hacen una lectura más (el turno abierto, que no existe); (3) si la fila del empleado no existe o es de otra tienda, el servicio responde `errors.employees.notFound` en vez del error crudo de Prisma (las acciones ya lo chequeaban antes); (4) el "antes" del historial de una edición se lee bajo el bloqueo; (5) el rechazo `alreadyMember` de T27, que ya estaba declarado.
- **`revalidatePath` de la pantalla de cajas en `remove-employee.action.ts`, `edit-employee.action.ts` y `leave-store.action.ts`:** era lo que la nota de la etapa 6 dejaba "para la etapa que los conecta". Se pidió en la revisión de código 1 (decisión del coordinador) y `remove-employee.action.ts` se sumó a 11.1. Cuando la etapa 13 agregue `shifts/[shiftId]`, esas tres acciones también tienen que revalidar ese patrón.
- **Quitar "Operar caja" solo cierra el turno si la fila tenía el permiso prendido** (`true` → `false`, como dice 4.12). Un turno abierto de alguien que ya no tenía el permiso antes de esta etapa (solo posible en las tiendas de prueba) no se cierra al editar: lo cierra un supervisor o una baja.
- **`runEmployeeLifecycleTransactionData(run)`** nueva en `features/employees/data/run-employee-lifecycle-transaction.data.ts`, sin estar listada en `tasks.md`: abre la transacción de las cuatro rutas de empleados (quitar, renunciar, editar permisos y aceptar invitación), hace el `SET LOCAL lock_timeout = '10s'` y usa `STOCK_TRANSACTION_OPTIONS`. Así `employee-management.service.ts` e `invitation-acceptance.service.ts` no importan Prisma: la regla es "Prisma solo en `*.data.ts`" y los servicios de empleados no son de los de ventas y cajas que abren la transacción ellos mismos. Los 11 servicios de cajas de Horacio siguen como están (decisión de Arturo, 2026-11-13).

Etapa 14b (revisión `reviews/stage-14b-code-review-1.md`, `CON OBSERVACIONES`):
- **Los bloqueos de caja de S7 y de "Cerrar tienda" solo se miran en tiendas con la bandera** (`isCashRegistersAvailable`, 4.18): `getBranchCashBlockersService` responde "nada bloquea" sin leer, y `deleteStoreService` y el cierre automático no leen turnos ni efectivo. Una tienda sin la bandera no puede tener turnos ni efectivo, y tampoco podría resolverlos ("Retirar efectivo" responde `notAvailable`). ❓ Pregunta de producto abierta (solo con la bandera, como quedó, o siempre).
- **Archivar una sucursal archiva sus cajas en todas las tiendas, con o sin la bandera** (`archiveBranchCashRegistersData`, sin condición): así toda caja activa está en una sucursal activa el día que la bandera se prenda. ❓ Pregunta de producto abierta.
- **Lo que cambia en una tienda sin cajas al archivar una sucursal:** (1) toma la tienda `KEY SHARE` (T26), así que espera hasta 10 s si en ese momento se cierra la tienda, se crea una sucursal o se cambia la principal; (2) la transacción pasa de 5 s a 20 s de tiempo máximo y de 2 s a 5 s de espera por una conexión (`STOCK_TRANSACTION_OPTIONS`): un archivado lento puede retener la sucursal `FOR UPDATE` hasta 20 s, y las ventas de esa sucursal esperan mientras tanto; (3) un `UPDATE` más, el de las cajas. Cerrar la tienda y el cierre automático no cambian en nada sin la bandera.
- **Cerrar tienda y la transacción de la tienda del cierre automático siguen con las opciones de transacción por defecto** (5 s y 2 s), no con `STOCK_TRANSACTION_OPTIONS` como pide 4.0 para todas las filas de su tabla: tienen la tienda en `FOR UPDATE`, que frena todas las ventas, y conviene que sigan cortas. Es el comportamiento de antes.
- **Sin `SET LOCAL lock_timeout = '10s'` en los cuatro servicios de tiendas** (archivar sucursal, transferir la principal y archivar, cerrar tienda, y la transacción de la tienda del cierre automático): `lib/prisma.ts` ya pone 10 s en toda conexión y el valor es el mismo. Las transacciones por turno del cierre automático sí lo llevan (`runCashLifecycleTransactionData`). El test de orden de 9.1 no tiene que esperar esa línea en esos cuatro caminos.
- **`runCashLifecycleTransactionData(run)`** nueva en `features/cash-registers/data/run-cash-lifecycle-transaction.data.ts`, sin estar listada en `tasks.md`: abre la transacción de cada cierre de turno del cierre automático. Mismo criterio que `runEmployeeLifecycleTransactionData` de la 14a (Prisma solo en `*.data.ts`).
- **`autoCloseStoreCashShiftsService(storeId, actorUserId)`** (`services/auto-close-store-cash-shifts.service.ts`) y **`listOpenCashShiftsOfStoreData`** (`data/list-open-cash-shifts-of-store.data.ts`) nuevos, sin estar listados: son el "una transacción por turno abierto" de 4.12. Un turno que no se puede cerrar se registra con `console.error` y se saltea; la relectura adentro de la transacción de la tienda hace que esa tienda espere a la próxima corrida. El aviso `SHIFT_AUTO_CLOSED` lleva como actor al dueño de la tienda, como el `STORE_DELETED` del mismo cron; la etapa 15 tiene que decidir si un cierre `AUTO_STORE_CLOSED` avisa a alguien.
- **`getBranchCashBlockersService` y `assertBranchHasNoCashBlockersService`** (`services/branch-cash-blockers.service.ts`): la misma lectura sirve para el chequeo real (con `tx`, detrás de la sucursal en `FOR UPDATE`) y para el aviso previo del diálogo (sin `tx`). Los errores son `errors.branch.hasOpenCashShifts`, `errors.branch.hasCashInRegisters` y `errors.branch.hasSupplierPayments` (en `BRANCH_ERROR_MESSAGES`), y `errors.store.hasOpenCashShifts` para la tienda. `classifySyncError` manda a "revisión" las claves `errors.branch.*` y `errors.store.*`, pero ninguna venta recibe estas.
- **El aviso previo de archivar sucursal es una acción nueva**, `features/stores/actions/get-branch-cash-blockers.action.ts`, hermana de `get-branch-has-open-orders.action.ts` (que no se tocó: devuelve un booleano y cambiarle la forma rompía a su llamador). El diálogo muestra un paso sin salida con cada bloqueo y cómo resolverlo; si el aviso no se pudo leer, el flujo sigue y el servicio rechaza al confirmar.
- **`deleteStoreService` devuelve `cashLeftInRegisters` y `pendingSupplierPaymentIds` como campos opcionales**, ausentes (no `undefined`) en una tienda sin la bandera, para que el resultado sea igual al de antes. La `metadata` de `STORE_DELETED` los lleva solo si no están vacíos, en el cierre manual y en el automático.
- **El bloqueo vencido se traduce en `actionWrapper`, antes de las ramas de Prisma, y no adentro de `normalizePrismaError`** (como decía la tarea): con Prisma 7.2.0 y `@prisma/adapter-pg`, una consulta cruda recibe `P2010` con el error del adaptador en `meta.driverAdapterError.cause`, pero una consulta de modelo recibe el error del adaptador tal cual, que no es un `PrismaClientKnownRequestError`. `isLockTimeoutError` (`features/global/utils/lock-timeout-error.ts`) lee las dos formas, el `code` directo y, como último recurso, el texto de Postgres. Vale para **todas** las acciones de la app. La cola sin conexión de ventas lo sigue mandando a "reintentar". Con esto se cierra el hueco de `errors.cashRegisters.busy` de las etapas 3 y 14a; la forma real del error la confirma el `dbtest` del tester.
- **El texto de `errors.cashRegisters.busy` pasó a ser neutro** ("Hay otra operación en curso. Probá de nuevo en unos segundos."); el de 4.0 ("Hay una venta en curso en esta caja…") ya no vale. La clave conserva el nombre aunque ahora es de toda la app.
- **Los turnos `CONFLICT` no frenan** ni el archivado ni el cierre de la tienda: `hasOpenCashShiftsData` y `getBranchCashBlockersData` miran solo `OPEN`. La etapa 19, que es la que empieza a escribir ese estado, tiene que decidirlo.
- **Pendiente de la corrección de la revisión 1:** `delete-branch.action.ts` y `transfer-main-and-delete-branch.action.ts` tienen que revalidar la pantalla de cajas (`CASH_REGISTERS_SCREEN_ROUTE_PATTERN`), porque ahora archivan cajas. Cuando la etapa 13 agregue `shifts/[shiftId]`, también ese patrón.

Etapa 12 (implementación, 2026-11-13):
- **Causa de R-11, confirmada leyendo el código antes de cambiar nada.** Son dos problemas distintos:
  1. **El widget no se actualizaba después de vender.** `usePosLastOrders` (`features/sales/hooks/use-pos-last-orders.ts`) pedía las órdenes solo en un efecto que dependía de `storeId`: cargaba al entrar y al cambiar de tienda, y nada más. Al terminar una venta, `pos-page-content.tsx` llamaba a `router.refresh()`, que vuelve a renderizar los componentes de servidor pero no vuelve a correr los hooks de cliente: la lista quedaba igual hasta tocar "Actualizar" o cambiar de tienda. Lo mismo pasaba cuando la cola sin conexión subía una venta. El cajón no tenía este problema al abrirlo (pide cada vez que se abre), solo si quedaba abierto.
  2. **"Hoy" del cajón no era el día argentino.** `getLastOrdersForDrawerData` calculaba la medianoche con `new Date().setHours(0, 0, 0, 0)` en el servidor, que corre en UTC. De 00:00 a 21:00 (hora argentina) el cajón traía también las ventas de las 21:00 a las 24:00 del día anterior; de 21:00 a 24:00 la fecha UTC ya es la del día siguiente, así que "hoy" empezaba a las 21:00 de hoy y desaparecían todas las ventas del día ("no cargan"). Se ve también en el test de la acción (`get-last-orders-for-drawer.action.test.ts`): Bun corre los tests en UTC y el test arma su "hoy" con la misma cuenta que usaba el servidor; corrido a las 21:49 (hora argentina) con el código nuevo, cuenta como de hoy una orden de "ayer" que para Argentina sí es de hoy.
- **Arreglo de la recarga:** evento de ventana `POS_SALE_COMPLETED_EVENT` (`'pos:sale-completed'`, en `features/sales/constants/pos.ts`). Lo dispara el `onSuccess` del checkout en `pos-page-content.tsx` (solo la venta que creó el servidor, con `result`; ver la corrección de la revisión 1 más abajo) y `use-offline-order-sync.ts` después de una ronda que subió al menos una venta de la cola. El widget lo escucha siempre; el cajón, solo mientras está abierto (cerrado, pide al abrirse). `use-offline-order-sync.ts` no estaba en la lista de la tarea: es donde la venta encolada llega al servidor, y sin el evento ahí la venta subida no aparecía hasta la próxima venta. Los dos hooks descartan una respuesta que llega después de un pedido más nuevo. El widget muestra los esqueletos solo en la primera carga: en las recargas deja las filas y gira el ícono de "Actualizar", para que no parpadee después de cada venta.
- **Alcance, decidido en el servidor:** `getPosOrdersScopeData(storeId, userId)` (`features/cash-registers/data/get-pos-orders-scope.data.ts`, nueva) devuelve `{ kind: 'store' }` o `{ kind: 'shift', shiftId, cashierUserId, openedAt }` (tipo `PosOrdersScope`). Fuera de la bandera no hace ninguna consulta de cajas; con la bandera lee el modo y el turno abierto de quien pregunta, y sin turno o en "Sin cajas" responde toda la tienda. Las dos acciones (`getPosLastOrdersForDrawerAction`, `getLastOrdersAction`) la llaman con el usuario de la sesión; el cliente no manda ningún id de turno. `buildPosOrdersWhere` (`features/sales/utils/build-pos-orders-where.ts`, nueva) arma el `where`: con turno, órdenes con algún pago de ese turno (cualquier estado: la venta pasó por ese cajón) **o** creadas por ese cajero (`createdByUserId`) desde la apertura (una venta sin pagar no tiene pago). Con turno no se aplica el corte de "hoy": el turno es la ventana, aunque haya empezado ayer.
- **El widget sin turno no tiene corte de día**, como antes: nunca lo tuvo (las últimas 3 de la tienda). El día argentino (`startOfArgentineToday`, con `startOfDayInTimeZone`) se aplica al cajón, el único que tenía "hoy". Así el arreglo no cambia qué órdenes se ven sin turno, solo desde qué medianoche cuenta el cajón (11.2).
- **El cliente pasa `cashShiftId` al widget y al cajón solo como clave de recarga** (props opcionales `cashShiftId` en `PosLastOrdersProps` y `PosLastOrdersDrawerProps`): al abrir o cerrar un turno las dos listas se vuelven a pedir. El cajón, con turno y sin ventas, dice "Todavía no hay ventas en este turno" en vez de "No hay ventas hoy". No se leyó `usePosCashShift` dentro de esos componentes para no exigir el proveedor (los tests del cajón lo montan sin él).
- **Cierre ciego en las listas:** ni el cajón ni el widget muestran sumas (cada venta con su monto), así que no hubo nada que esconder.
- **Las funciones de datos conservan la firma anterior** (`scope` opcional, por defecto toda la tienda), para no romper `later-payments.dbtest.ts`, que llama a `getLastOrdersForDrawerData(storeId)`.
- **Ticket de cierre:** la ruta `(print)/stores/[subdomain]/cash-shifts/[shiftId]/print` responde `notFound()` sin acceso a la tienda, fuera de la bandera, si el turno no es de esa tienda, **si todavía no está cerrado** (es el ticket de cierre) o si §7 no lo permite (`canViewCashShiftReceipt`, `utils/can-view-cash-shift-receipt.ts`: el cajero del turno, quien lo cerró o un supervisor, que incluye al dueño). `getCashShiftReceiptData` (`data/get-cash-shift-receipt.data.ts`) lee lo que el cierre congeló (columnas de cierre del turno y `CashShiftMethodTotal`), no lo recalcula. Los movimientos van agrupados por tipo y categoría, sin los anulados y sin el retiro de cierre (que va como "Retiro"); los pagos pendientes a proveedor son los de la caja **en el momento de imprimir**. Un cierre sin conteo muestra "Sin conteo" y por qué se cerró solo.
- **Cierre ciego en el ticket:** como solo se imprime un turno cerrado, el ticket muestra todo también al cajero con cierre ciego: el esperado de efectivo y la diferencia ya los vio en los pasos 3 y 5 del cierre. Además incluye el esperado de cada método que no es efectivo, que el cajero ciego no vio en el cierre. ✅ Decidido por Horacio (2026-11-14, revisión de código 1 de la etapa 12): el ticket de un turno cerrado con cierre ciego, mirado por el propio cajero, muestra todo, incluido el esperado de los otros métodos.
- **`PrintPageShell` suma la prop opcional `title`** (`features/sales/components/print/print-page-shell.tsx` y `PrintPageShellProps`): la barra de arriba decía siempre "Comprobante #<número de orden>", y un turno no tiene número. Las páginas de órdenes siguen igual. El resto de esa barra ("Imprimir / Guardar PDF", "Cerrar") sigue en español fijo, como estaba.
- **`formatReceiptDateTime`** (`utils/format-receipt-date-time.ts`, nueva): la fecha y hora del ticket con la zona fija, porque el ticket se arma en el servidor. `fmtReceiptDate` de ventas no fija la zona (hallazgo menor anotado en `HALLAZGOS.md`).
- **"Imprimir ticket" en el paso 5:** `CloseStepDone` recibe `receiptHref` y abre el ticket en otra pestaña; `CloseCashShiftDialog` suma la prop opcional `subdomain` (la pasa `pos-page-content.tsx`) y arma la dirección con el `shiftId` de la respuesta del cierre. Sin `subdomain` no se muestra el botón. "Se mandó por mail a …" sigue para la etapa 15.
- **Textos:** `store.cashRegisters.receipt.*`, `store.cashRegisters.closeShiftDialog.done.printReceipt` y `store.sales.pos.lastOrdersDrawer.emptyShift`.
- **Corrección de la revisión de código 1 (2026-11-14), hallazgo 1 (bloqueante):** después de una venta encolada (sin conexión o sin respuesta del servidor), el evento hacía que el widget y el cajón llamaran a la acción dentro de `startTransition` sin `catch`; sin red la acción rechazaba y el error caía en el `error.tsx`, que tapaba el POS. Dos cambios:
  1. `usePosLastOrders` y `usePosLastOrdersDrawer` atrapan el rechazo (`.catch(() => null)`, como `use-pos-product-search.ts`). Si el pedido falla (rechazo o `hasError`), **conservan las filas que había** en vez de vaciar la lista. El descarte de respuestas viejas (`requestRef`) sigue igual.
  2. El `onSuccess` del checkout en `pos-page-content.tsx` dispara `POS_SALE_COMPLETED_EVENT` **solo si llega `result`**: la venta encolada llama a `onSuccess()` sin resultado (los dos caminos de `queueSale` en `pos-checkout-form-content.tsx`), y la venta que creó el servidor siempre trae su `PosOrderResult`. El checkout no cambió; se documentó en `onSuccess` de `PosCheckoutFormDialogProps` y `PosCheckoutFormContentProps` que sin `result` la venta quedó encolada. La venta encolada recarga las listas cuando `use-offline-order-sync.ts` la sube. No hay otra llamada nueva de esta etapa a una acción dentro de una transición.
- **`formatReceiptDateTime` comparte las opciones de `formatShiftOpenedAt`** (menor 2 de la revisión 1): `format-shift-opened-at.ts` exporta `SHIFT_DATE_TIME_OPTIONS` y el ticket le suma `year: 'numeric'`. Mismo resultado.
- **El ticket no muestra la cantidad de ventas del turno.** ✅ Decidido por Horacio (2026-11-14, menor 3 y pregunta 1 de la revisión de código 1 de la etapa 12): "ventas y cobros por método" (S12) es lo cobrado por método, como está.

Etapa 13 (revisión `reviews/stage-13-code-review-1.md`):
- **Sin acción `getCashShiftDetailAction`.** §7 y la tarea 13.1 la nombran, pero el único lector del detalle es la página de servidor `operations/cash-registers/shifts/[shiftId]/page.tsx`, que llama a `getCashShiftDetailService` directo (`services/get-cash-shift-detail.service.ts` + `data/get-cash-shift-detail.data.ts`). Una acción sin consumidor sería lo mismo que se borró en la etapa 6. La regla de §7 vive en el servicio: solo un supervisor (incluido el dueño) ve el detalle, de cualquier turno de la tienda; todo lo demás, `notFound()`, igual que un id que no existe.
- **"O del que acaba de cerrar" (§7) lo cubre el ticket**, no esta página: un cajero ve su turno cerrado en la ruta de impresión de la etapa 12 (`canViewCashShiftReceipt`), y el detalle de turnos cerrados queda para supervisores.
- ✅ **Solo supervisores ven el detalle de un turno, también el abierto** (decisión de Horacio, 2026-11-14, pregunta 1 de `reviews/stage-13-code-review-1.md`, opción (c)). Solo el dueño y quien tiene `can_supervise_cash_registers` ven el detalle, abierto o cerrado; cualquier otro, incluido el cajero de su propio turno abierto, recibe "no encontrado". Motivo: con cierre ciego, los pagos del detalle separados por método le dejarían reconstruir el esperado (§4.4). El cajero tiene el POS mientras el turno está abierto y el ticket al cerrarlo. Esto reemplaza "un cajero solo puede ver su turno abierto" de §6.3 y la excepción del cajero en la fila de §7.
- **Cerrar un turno ajeno: fuente del diálogo de cierre desacoplada del POS.** `CloseCashShiftDialog`, `CloseStepChecklist` y `useCloseCashShift` leen el turno con `useCloseCashShiftSource()` (`hooks/use-close-cash-shift-source.ts`), que devuelve el `CloseCashShiftSourceContext` (`context/close-cash-shift-source-context.tsx`, nuevo) si está montado y si no el `PosCashShiftContext` de siempre. En el POS no se monta el contexto nuevo: el comportamiento no cambia. Desde la pantalla de cajas, `CloseForeignCashShiftDialog` (`components/admin/close-foreign-cash-shift-dialog.tsx`) pide el turno por id con `useForeignCashShiftForClose(shiftId)` (`hooks/use-foreign-cash-shift-for-close.ts`; se llamaba `useCashShiftCloseSource`, renombrado en la corrección por el menor 1 de la revisión) y monta el contexto; muestra un spinner hasta que llega, y si el turno ya no está abierto avisa y no abre nada.
- **Lectura nueva por id:** `getOpenCashShiftSummaryByIdData(storeId, shiftId)` en `get-cash-shift-summary.data.ts` (comparte el `select` y el armado con `getCashShiftSummaryData`) y la acción `getCashShiftForCloseAction(shiftId)` (supervisor + bandera; turno `OPEN` de la tienda o `SHIFT_NOT_OPEN`). Responde con la misma forma que `getMyCashShiftAction` y sin `applyBlindVisibility`: quien la puede leer es supervisor y siempre ve el esperado (S2, Q1), así que el diálogo nunca revela.
- **`CashRegisterScreenRow.openShift` suma `id`** (`list-store-cash-registers.data.ts`), para "Ver turno" y "Cerrar turno" en la fila de una caja en uso (solo supervisores).
- **Esquemas propios:** `schemas/correct-cash-shift-count.schema.ts` (con `correctCashShiftCountFormSchema` para el diálogo) y `schemas/list-cash-shifts.schema.ts` (filtros por sucursal, caja, cajero y días `YYYY-MM-DD`; página con tope `CASH_SHIFT_HISTORY_MAX_PAGE_SIZE = 100`).
- **Error nuevo `SHIFT_NOT_CLOSED`** (`errors.cashRegisters.shiftNotClosed`): corregir el conteo de un turno que no está `CLOSED` (también `CONFLICT`). Un turno cerrado sin conteo se puede corregir; la corrección guarda `previousCountedCash = null`.
- **Historial de actividad:** acción nueva `CASH_SHIFT_COUNT_CORRECTED` (`activity-log.constants.ts`, zona de Arturo ya listada en 11.1), con `correctionId`, conteo anterior y corregido en la `metadata`. `notifyCashEvent` suma el evento `COUNT_CORRECTED`; el aviso `CASH_REGISTER_ALERT` queda para la etapa 15, como el resto.
- **Constantes nuevas:** `STALE_CASH_SHIFT_AFTER_MS` (24 h; la usa ya la tarjeta y la va a usar el aviso de la etapa 15), `CASH_SHIFT_HISTORY_PAGE_SIZE` (20), `CASH_SHIFT_DETAIL_ROUTE_PATTERN` para `revalidatePath`. Revalidan el detalle: cerrar, corregir y las tres acciones de empleados que pueden cerrar un turno (quitar, renunciar, editar). Crear o anular un movimiento y cambiar o anular un pago no lo revalidan (menor 3 de la revisión; la página es dinámica).
- **Tarjeta de turnos de más de 24 h:** `data/list-stale-cash-shifts.data.ts` lista los turnos `OPEN` abiertos antes del umbral, sin mirar `staleAlertedAt` (eso es del aviso). Los cajeros del filtro del historial salen de `data/list-cash-shift-cashiers.data.ts` (quien abrió algún turno en la tienda). Las dos lecturas se hacen solo si quien mira supervisa.
- **Pantalla de cajas con pestañas** ("Cajas" e "Historial de turnos") solo para supervisores; quien solo configura sigue viendo la lista sin pestañas. Las pestañas usan `Tabs` de shadcn con el mismo estilo que el detalle de producto.
- **Detalle con encabezado propio** (`StoreDetailPageHeader`, migas Operaciones › Cajas › turno) y `loading.tsx` propio (`CashShiftDetailSkeleton`); `use-store-page-header-data.ts` devuelve `null` para esa ruta (`isCashShiftDetail`), como el detalle de sucursal. Resuelve el hallazgo 5 de `reviews/stage-6-code-review-1.md`.
- **Sin "Anular" en los movimientos del detalle** (como dice 6.3; decisión del coordinador) y sin "Cerrar turno" desde el detalle de un turno abierto: se cierra desde la fila de la caja o la tarjeta de más de 24 h. Anular un movimiento de un turno cerrado no tiene interfaz todavía (pendiente en `HALLAZGOS.md`).
- **Archivos sumados que el plan no listaba:** `cash-shift-detail-skeleton.tsx`, `cash-shift-history-column-header.tsx`, `cash-shift-history-row.tsx`, `close-foreign-cash-shift-dialog.tsx`, el contexto y los dos hooks de arriba, `utils/cash-shift-detail-href.ts` y `utils/format-signed-cash.ts` (el signo de una diferencia, como en el paso 5 y el ticket).
- **Props de la pantalla requeridas** (`subdomain`, `staleShifts`, `cashiers`, `onCloseShift`) y `openShift.id` requerido. La primera vuelta los dejó opcionales; en la corrección (menor 2 de la revisión) volvieron a ser requeridos, y los fixtures de `cash-registers-screen.test.tsx` se completaron solo con datos para que compile (los casos nuevos los escribe el tester).

### Etapa 15 (avisos y comprobante por mail)

- **El envío de avisos vive en `dispatch-cash-alert.service.ts`** (nuevo), que `notifyCashEvent` llama sin esperar y con `.catch`; el plan decía que todo estaba dentro de `notifyCashEvent`. Los llamadores no se tocaron, y todos llaman después del commit.
- **Archivos sumados que el plan no listaba:** `data/get-cash-alert-context.data.ts`, `data/list-cash-alert-email-recipients.data.ts`, `data/claim-stale-cash-shifts.data.ts`, `utils/build-cash-shift-closed-email-props.ts`, `constants/cash-shift-email.constants.ts`, `components/admin/stale-shifts-home-card.tsx` (envuelve `StaleShiftsCard` con el diálogo de cierre) y `features/notifications/utils/format-cash-register-alert-message.ts`.
- **El mail va con textos fijos en español** (`constants/cash-shift-email.constants.ts`), como los otros mails de la app; no pasa por `messages/*.json`.
- **Revisión 1 corregida (vuelta 2):** `MOVEMENTS_AFTER_REVEAL` se emite al cerrar si hay movimientos `recordedAfterReveal` sin anular (`data/count-movements-after-reveal.data.ts`), y el aviso al cajero del turno anterior solo sale si sigue siendo dueño o empleado activo. Ver `reviews/stage-15-code-review-1.md` y `-2.md`.

Etapa 17 (implementación, 2026-11-15; adelantada a la 15 y la 16 con el OK de Horacio):
- **Una página de servidor, sin acción.** `analytics/balance/page.tsx` lee los filtros de la URL y llama a `getBalanceReportService` (`services/get-balance-report.service.ts`), que convierte los días en instantes argentinos (`startOfDayInTimeZone` / `endOfDayInTimeZone`), lee todo en paralelo y arma las dos vistas. Mismo patrón que la página de Analíticas (filtros en la URL con nuqs y `shallow: false`, lectura en el servidor) y que el detalle de un turno (etapa 13: sin acción si no hay un consumidor de cliente). Los filtros se validan con `schemas/balance-filters.schema.ts`, que nunca rechaza: un valor que no se puede leer queda `null` y se usa el valor por defecto.
- **Guard:** acceso a la tienda, bandera y `can_view_reports` (o dueño); cualquier otra cosa, `notFound()`, como las demás rutas de cajas. Analíticas muestra "acceso denegado" a quien no tiene el permiso; el balance no, para que la ruta parezca no existir fuera de la bandera y sin permiso por igual.
- **Período por defecto:** los últimos 7 días argentinos, con hoy (`BALANCE_DEFAULT_RANGE_DAYS`). Con un solo día en la URL, ese día; días al revés se invierten.
- **Qué fecha cuenta en cada bloque:** cobros por `paidAt`, devoluciones por `processedAt`, movimientos por `createdAt`, diferencias por `closedAt` (con todos los ajustes del turno, se hayan escrito cuando sea, igual que el historial), gastos fuera de caja por `spentAt`. Cobrado por día y diferencias por día salen de `groupByArgentinaDay` (`formatDateInTimeZone`).
- **Sucursal de un cobro o una devolución con turno:** la del turno, no la de la orden (la plata entró o salió de ese cajón, aunque la orden sea de otra sucursal cobrada en el mostrador). Sin turno, la de la orden. Así "cobrado en efectivo, en cajas" de una sucursal es la suma de sus turnos.
- **Grupos de cobro:** "en cajas" si tiene turno; "cobros online" si no tiene turno, tiene `mpPaymentId` y la orden es `STOREFRONT`; "sin caja" todo lo demás (`classifyBalancePayment`). **Medio de una devolución:** `cashSource` si es local; si no, "Mercado Pago" si tiene `mpRefundId` o su pago tiene `mpPaymentId`; si no, "sin dato" (`classifyBalanceRefund`).
- **Filtros de caja y cajero:** acotan cobros, devoluciones, movimientos y diferencias a los turnos de esa caja o persona (los movimientos entre turnos, sin turno, solo entran con el filtro de caja). Los gastos fuera de caja no son de ninguna caja: con esos filtros no se muestran, y la pantalla lo dice. ✅ **El resultado no se filtra por caja ni por cajero** (Horacio, 2026-11-15, opción (a) de la pregunta 1 de `reviews/stage-17-code-review-1.md`): una orden es de una sucursal, no de una caja (se puede cobrar en varios turnos), así que el resultado es siempre el de la tienda o la sucursal elegida, con una aclaración en pantalla y en el CSV.
- **Base del resultado (S10):** las órdenes `COMPLETED` creadas en el período (`createdAt`), filtradas por sucursal: las mismas que usa el ingreso de Analíticas (`get-analytics-kpis.data.ts`), con una aclaración en pantalla. "Ventas sin impuestos" = Σ `total` − Σ `taxTotal` (envío y recargos incluidos: son ingreso); "Reembolsos" = sus devoluciones `SUCCEEDED` menos la parte de impuesto de cada una (proporcional al impuesto de su orden); "Costo de lo vendido" = Σ cantidad × `costSnapshot` de sus líneas, menos lo que volvió al stock (líneas de devoluciones `SUCCEEDED` con `returnToStock`). Una línea sin `costSnapshot` no suma y, como una con `costSnapshotIsEstimate`, prende "incluye costos estimados". Son cuatro sumas en SQL (`data/balance/get-balance-sales-and-costs.data.ts`), sin traer filas. Ventas y reembolsos van en dos líneas, no en una.
- **Resultado y bloque de información:** `computeBalanceResult` arma las dos variantes ("con costos y gastos" y "sin"); el servidor manda las dos y los chips cambian sin volver a pedir. Las líneas de gasto que restan salen solo si tienen monto. El bloque "Información (no resta)" se muestra en las dos variantes, con una línea por categoría y origen: de caja (con turno), "Retirar efectivo (caja libre)" (sin turno) y fuera de caja (un gasto fuera de caja con categoría "Pago a proveedor" o "Retiro del dueño", posible desde la etapa 18).
- **`utils/summarize-balance-flow.ts` nuevo**, sin estar listado: arma el flujo de caja (cobrado por grupo, método y día; devoluciones por medio; movimientos por categoría con los de entre turnos aparte; diferencias por día de cierre, sucursal, caja y cajero sumando `computeExplainedDifference` de cada turno; gastos fuera de caja por categoría). Puro, como los otros tres. Un turno cerrado sin conteo no suma diferencia y se cuenta aparte ("sin conteo").
- **CSV:** `buildBalanceCsv` reusa `buildCsvText` y `downloadCsvFile` de `features/product-import` (separado por `;`, primera línea `sep=;`, Windows-1252: Excel en castellano separa las columnas y lee las comas decimales), en vez del Excel de `AnalyticsCsvExport` (que, pese al nombre, baja un `.xlsx`). Exporta el flujo completo y la variante del resultado que se está viendo, con su bloque de información. **Corrección de la revisión 1 (hallazgo 1):** debajo del período, una línea por cada filtro activo (sucursal, caja, cajero) con su nombre (un id escrito a mano que no está entre las opciones va tal cual); debajo del total del resultado, las mismas aclaraciones que la pantalla (costos estimados si hay; que el resultado no se filtra por caja ni cajero si hay ese filtro; la base de las ventas y las comisiones de MP, siempre), con las claves de mensajes existentes.
- **Tope del período (corrección de la revisión 1, hallazgo 2):** como mucho 366 días argentinos con los dos extremos (`BALANCE_MAX_RANGE_DAYS`). Si se pide más, se conserva `to`, se mueve `from` y la pantalla lo dice debajo del período (`store.analytics.balance.rangeCapped`; `BalanceFilters.rangeCapped`). Una fecha que no existe en el calendario (`2026-02-31`) se descarta como cualquier valor ilegible (se usa el valor por defecto) en vez de correrse al mes siguiente.
- **Nombres de los cajeros (corrección de la revisión 1, hallazgo 6):** `data/get-cashier-names.data.ts` (`getCashierNamesData`) reemplaza la búsqueda repetida en `list-cash-shifts.data.ts`, `list-cash-shift-cashiers.data.ts` y `balance/get-balance-shift-differences.data.ts`. Quedan otras cuatro copias en `features/cash-registers/data/` (`get-cash-registers-screen`, `get-cash-shift-detail`, `get-cash-shift-receipt`, `list-stale-cash-shifts`), fuera de lo pedido.
- **Diferencias sin conteo (corrección de la revisión 1, hallazgo 4):** una fila con todos sus turnos sin conteo muestra "—" en "Diferencia al cierre" y "Diferencia explicada" (y en la línea corta del celular). El CSV deja vacías esas dos celdas (corrección de los tests vuelta 1, hallazgo 2; los ajustes posteriores se siguen escribiendo, como en la pantalla).
- **Cero sin signo (corrección de los tests vuelta 1, hallazgo 1):** el `round2` de `compute-balance-result.ts` y de `summarize-balance-flow.ts` normaliza `-0` a `0` (`|| 0`), así una línea en cero ("Reembolsos", "Costo de lo vendido") no se lee "-$ 0,00". `formatSignedCash` no se tocó: la usan el ticket y el cierre.
- **Archivos sumados que el plan no listaba:** `data/balance/list-balance-registers.data.ts` (las cajas del filtro, archivadas incluidas y marcadas), `hooks/use-balance-labels.ts` (los nombres de cada línea, compartidos por la pantalla y el CSV), `utils/format-balance-day.ts`, `utils/balance-href.ts`, las constantes `BALANCE_DEFAULT_RANGE_DAYS`, `BALANCE_PAYMENT_GROUPS`, `BALANCE_DAY_FIELD`, `BALANCE_REFUND_MEDIUMS` y `BALANCE_DIFFERENCES_ROW_GRID_CLASSNAME`. `RESULT_CATEGORY_TREATMENT` ya existía desde la etapa 1.
- **Encabezado:** la ruta queda con el encabezado genérico de la sección ("Analíticas"); el título "Balance general" y "Volver a Analíticas" van en el cuerpo de la página. Darle un encabezado propio pide tocar `features/stores/hooks/use-store-page-header-data.ts` (zona de Arturo, no nombrada en 11.1 para esta etapa).
- **Botón en Analíticas:** va en la ranura `action` de `AnalyticsFilters`, al lado de "Exportar Excel", así `analytics-filters.tsx` no se toca. Solo cambia `analytics/page.tsx` (ya listado en 11.1).
- **"Nuevo gasto"** (6.3) queda para la etapa 18, como dice `tasks.md`; la tabla `store_expenses` ya se lee.
- **"Retirar efectivo" y "Aportar efectivo" con la caja libre** salen en líneas propias ("Retirar efectivo (caja libre)", "Aportar efectivo (caja libre)"), en los movimientos del flujo y en "Información (no resta)", y no sumados a "Retiro del dueño" / "Aporte del dueño" como dice 4.17. Sigue a 4.14, que nombra "Retirar efectivo" aparte de los retiros del dueño y de cierre (anotado en la revisión `reviews/stage-17-code-review-1.md`).

Etapa 18 (implementación, 2026-11-15, Horacio, rama `feature/cash-store-expenses`):
- **Chequeo de acceso de la foto (`receipt`):** faltaba. `upload-media.action.ts` y `delete-media.action.ts` no se tocaron: los dos ya llaman a `canManageMedia`, que lee la regla de cada tipo en `MEDIA_OWNERSHIP_RULES` (`features/global/constants/media.constants.ts`), y ahí `receipt` estaba como `'unchecked'` (bastaba con iniciar sesión). Pasó a `'store'`: la carpeta es el id de la tienda y hace falta ser dueño o empleado de esa tienda, como las fotos de producto. El archivo tocado es `media.constants.ts` (zona de Arturo, en vez de los dos de 11.1); **avisarle**. Rompe a propósito la aserción de `receipt` en `__tests__/features/global/utils/can-manage-media.test.ts:64`, que describe la regla vieja.
- **Historial de actividad:** dos acciones nuevas, `STORE_EXPENSE_CREATED` y `STORE_EXPENSE_VOIDED`, y una entidad nueva, `STORE_EXPENSE`, en `features/global/constants/activity-log.constants.ts` (zona compartida; **avisar a Arturo**), con sus textos en `activityLog.actions` y `activityLog.entityTypes`. Se escriben con `fireLog` directo desde los dos servicios, como los ajustes y las cajas (4.1, 4.2), y no con `notifyCashEvent`: 4.15 no está entre los puntos de 4.3 a 4.12 que lo usan, y así la etapa no choca con los cambios de la etapa 15 (PR #545) en ese archivo.
- **La bandera sí, el modo no:** crear y anular exigen `isCashRegistersAvailable` (4.18), pero no un modo distinto de "Sin cajas": un gasto pagado fuera de toda caja no depende de si la tienda usa cajas.
- **Sucursal de otra tienda:** además de `lockOpenBranchForStockData` (que solo dice si existe y está abierta), el servicio comprueba que la sucursal sea de la tienda (`isBranchOfStoreData`), bajo el mismo bloqueo; si no, `errors.branch.notFound`.
- **`spentAt`:** la acción recibe el día argentino (`YYYY-MM-DD`, validado con `isCalendarDay`, que pasó de `balance-filters.schema.ts` a `utils/is-calendar-day.ts` para usarlo en los dos esquemas) y el servicio guarda su primer instante (`startOfDayInTimeZone`), así el balance lo cuenta ese día.
- ✅ **Fechas futuras: se rechazan** (Horacio, 2026-11-15, corrección de `reviews/stage-18-code-review-1.md`). Un gasto con fecha posterior a hoy en hora argentina (`formatDateInTimeZone`) no se acepta: lo rechaza `spentAtField` en `store-expense.schema.ts`, que comparten el esquema de la acción (servidor) y el del diálogo, con `errors.cashRegisters.storeExpenseDateFuture` (es y en). El campo de fecha del diálogo lleva `max` = hoy; para eso `InputField` (componente global, `features/global/components/form/input-field.tsx` y `features/global/types/form.ts`) suma la propiedad opcional `max`, que pasa al `input` nativo (no al `textarea`). Es un cambio aditivo en un componente compartido: **avisar a Arturo**.
- ✅ **Bucket `receipts`** (Horacio, 2026-11-15): existe en Supabase y es público, y así queda. Desde el repo no se ve (no hay migraciones de storage); lo confirmó Horacio.
- **La URL de la foto se valida** (`utils/is-store-receipt-url.ts`): tiene que ser `https:`, del mismo origen que `NEXT_PUBLIC_SUPABASE_URL` (leída como en `isOwnStorageUrl`) y empezar con `/storage/v1/object/public/receipts/<storeId>/` (corrección del hallazgo 1 de la revisión 1: antes aceptaba `http:` y cualquier host, y buscaba `/receipts/` en cualquier parte del path). Si no, `errors.cashRegisters.storeExpenseReceiptInvalid`.
- **Anular:** si el `updateMany` no cambia nada, una lectura dentro de la misma transacción distingue "no existe en esta tienda" (`storeExpenseNotFound`, clave nueva) de "ya anulado" (`STORE_EXPENSE_ALREADY_VOIDED`).
- **La lista en el balance** (`store-expense-list.tsx`, debajo de la vista, en las dos vistas): los gastos uno por uno, del día más nuevo al más viejo, **con los anulados tachados** y su motivo (como los movimientos anulados en el detalle del turno), la foto en un `ImageLightbox` y "Anular". Se oculta con filtro de caja o de cajero, como los totales. La lee un `data` propio (`data/balance/list-balance-store-expenses.data.ts`) que llega en `BalanceReport.storeExpenseItems`; los totales siguen saliendo de `getBalanceStoreExpensesData` (sin anulados), sin cambios.
- **"Nuevo gasto"** va al lado de "Exportar CSV". El diálogo tiene sucursal ("Toda la tienda" por defecto, `STORE_EXPENSE_WHOLE_STORE_VALUE`, porque un ítem de `Select` no puede tener valor vacío), categoría, monto, fecha (hoy), motivo, descripción opcional (hasta 1000 caracteres, `STORE_EXPENSE_DESCRIPTION_MAX_LENGTH`) y `MediaField` con cámara. No manda ni se deja cerrar mientras la foto se sube (aviso `receiptUploading`; cerrar a mitad de la subida dejaba el archivo huérfano, hallazgo 2 de la revisión 1); si se cierra sin registrar, borra la foto ya subida con `deleteMediaFiles` (el diálogo se monta solo abierto, así que no usa `useDiscardUnsavedMediaOnClose`). Después de crear o anular, `router.refresh()`.
- **Props requeridas nuevas:** `BalanceReport.storeExpenseItems` y `BalancePageContentProps.storeId`. Los fixtures de `balance-components.test.tsx` y `build-balance-csv.test.ts` se completaron solo para que compile (`storeExpenseItems: []`, `storeId="store-1"`), y `balance-page-guard.test.tsx` y `balance-filters.test.ts` suman el mock de `list-balance-store-expenses.data` (sin él, el servicio consultaba la base real desde un unitario).
- **Archivos sumados que el plan no listaba:** `data/store-expense.data.ts`, `data/balance/list-balance-store-expenses.data.ts`, `schemas/store-expense.schema.ts`, `components/balance/store-expense-list.tsx`, `components/balance/void-store-expense-dialog.tsx`, `utils/is-calendar-day.ts`, `utils/is-store-receipt-url.ts`, y las constantes `STORE_EXPENSE_CATEGORIES`, `STORE_EXPENSE_DESCRIPTION_MAX_LENGTH`, `STORE_EXPENSE_WHOLE_STORE_VALUE`.

Etapa 19 (implementación, 2026-11-15, primera vuelta; rama `feature/cash-offline-shifts`):
- **Sin migración.** Alcanzó con `CashShift.clientReferenceId` (único por tienda) y el estado `CONFLICT`. Un turno `CONFLICT` **conserva su estado al cerrarse**: lo que distingue uno sin cerrar de uno cerrado es `closedAt` (`utils/is-cash-shift-still-open.ts` y, para Prisma, `STILL_OPEN_CASH_SHIFT_WHERE` en `constants/cash-registers.constants.ts`).
- **Los bloqueos de `cash-locks.data.ts` no cambiaron** (sus consultas las afirman al pie de la letra los tests de 9.1). Para un turno `CONFLICT`, y solo para ese, `withConflictClosedAtData` (`data/close-cash-shift.data.ts`) lee `closedAt` con una consulta simple bajo el bloqueo que el llamador ya tiene. Ningún camino nuevo toma `FOR UPDATE` sobre filas de cajas; el orden es el de 4.0 (abrir: tienda → modo → empleado → sucursal → caja → insert; cerrar: tienda → caja → turno → totales → turno → retiro → caja; movimiento: tienda → turno `SHARE` → insert).
- **Una acción para la cola, no tres cambios en las acciones de siempre:** `syncOfflineCashShiftOperationAction` (`actions/sync-offline-cash-shift-operation.action.ts`) recibe una operación `open`, `close` o `movement` (esquemas en `schemas/offline-cash-shift-operation.schema.ts`, armados sobre los de las acciones en línea) y llama a `openOfflineCashShiftService`, `closeOfflineCashShiftService` y `createOfflineCashMovementService`, nuevos, al lado de los de siempre (que no cambiaron). Responde `{ applied, shiftId, conflict }`; `applied: false` sin error cuando no aplica (tienda en "Sin cajas" al llegar la apertura, o un cierre o movimiento de un turno que nunca se registró), y la cola lo descarta.
- **Apertura sin conexión:** idempotente por `clientReferenceId` (se mira después de la tienda y otra vez bajo el bloqueo de la caja). Choque por caja o por persona → `CONFLICT`, sin `previousShiftId` y sin aviso de diferencia de apertura (la caja nunca fue suya), y `OFFLINE_OPEN_CONFLICT` al dueño y los supervisores (`CashOfflineOpenConflictEvent`, `dispatch-cash-alert.service.ts`). No pide motivo por la diferencia (el dispositivo no conocía el esperado real); si vino, se guarda. `openedAt` = hora del dispositivo, nunca después de ahora. Dos aperturas sin conexión de la misma persona a la vez en dos cajas siguen chocando contra `cash_shifts_one_open_per_user_idx` (`CASH_SHIFT_ALREADY_OPEN`, que la cola reintenta; el reintento ve la otra y queda `CONFLICT`). Lo que un reintento no arregla (sin permiso, sucursal o caja que ya no están, caja bloqueada por el plan) se rechaza como en línea y la operación va a revisión.
- **Cierre sin conexión:** sin revelar ni motivo (no se pudo mostrar el esperado); la diferencia la calcula el servidor al llegar y, pasada la tolerancia, sale `CLOSE_DIFFERENCE` como en cualquier cierre. `closedAt` = hora del dispositivo, nunca después de ahora. Si el turno ya estaba cerrado (un reintento, o lo cerró un supervisor en el medio) no escribe nada y responde `applied`: el conteo del cajero no pisa otro cierre. Un `CONFLICT` se cierra igual, sigue `CONFLICT` y **no toca `lastClosedCash`** (la caja la tiene el turno normal); el retiro de cierre se registra igual, vinculado a ese turno.
- **Movimiento sin conexión:** va a un turno abierto o a un `CONFLICT` sin cerrar; un turno ya cerrado lo rechaza (`CASH_SHIFT_NOT_OPEN`, a revisión). `cash_movements` no tiene columna de referencia y la etapa no cambia el esquema: la idempotencia es "ya hay un movimiento con el mismo turno, cajero, `createdAt` (la hora del dispositivo, sin recortar), tipo, categoría y monto" (`findOfflineCashMovementDuplicateData`).
- **`resolvePaymentCashShift`:** sin conexión, `PosOrderInput.cashShiftClientReferenceId` (nuevo, opcional, también en `order-creation.schema.ts`) se traduce al turno con `findCashShiftByClientReferenceData` antes del mismo `SHARE`; una referencia que el servidor no conoce es `CASH_SHIFT_UNKNOWN`. Un turno `CONFLICT` **ahora toma las ventas** de su dispositivo (P2 (a)): sin cerrar cuenta como abierto; cerrado, como `CLOSED` (ajuste `LATE_OFFLINE_SALE`). Antes daba `CASH_SHIFT_UNKNOWN`: rompe a propósito el caso "a shift in CONFLICT" de `__tests__/features/cash-registers/resolve-payment-cash-shift.test.ts`.
- **Decisión 2 de Horacio (un `CONFLICT` sin cerrar frena):** `hasOpenCashShiftsData`, `getBranchCashBlockersData` y `listOpenCashShiftsOfStoreData` usan `STILL_OPEN_CASH_SHIFT_WHERE`, y `autoCloseCashShiftService` cierra también un `CONFLICT` sin cerrar (sin tocar `lastClosedCash`). Los archivos son de `features/cash-registers`, pero cambian lo que frena archivar una sucursal, cerrar la tienda y el cierre automático (flujos de Arturo): **avisarle**. Solo en tiendas con la bandera (14b ya condiciona esas lecturas a `isCashRegistersAvailable`). Ningún archivo de `features/stores` ni de `features/employees` se tocó. Quitar un empleado o "Operar caja" sigue cerrando solo su turno `OPEN` (no se pidió).
- **Decisión 3 (MP sobre un `CONFLICT` cerrado):** `recordMpReversalAdjustmentData` escribe el ajuste si el turno no sigue abierto, con `CONFLICT` cerrado incluido.
- **La cola: mismo IndexedDB, mismo almacén, misma versión.** Las operaciones de turno van en el almacén `pending_orders` con `kind: 'cash-shift-operation'` (una venta no tiene `kind`), en vez de un almacén nuevo: un almacén nuevo pide subir la versión de la base, y una pestaña vieja abierta durante el despliegue (en cualquier tienda) dejaría de poder encolar ventas (`VersionError`). `listPendingOrders` las deja afuera; sus funciones viven en `features/sales/data/pending-cash-shift-operations.data.ts` (nuevo, repite `openDb`/`withStore` para que el módulo de la cola de ventas conserve sus exportaciones, que mockean los tests). Mismo lock entre pestañas (la misma ronda de `useOfflineOrderSync`).
- **"Se suben antes que las ventas", al implementar:** con alguna operación de turno en el dispositivo, la ronda va por hora del dispositivo (`planOfflineSync`) y `isWaitingOnCashShift` retiene lo que depende de algo de su turno que todavía no subió: la apertura va antes que las ventas, movimientos y cierre de su turno (aunque esté en revisión, hasta que se reintente o se quite), y el cierre va **después** de las ventas y movimientos de su turno hechos antes que él (si subiera antes, esas ventas llegarían a un turno cerrado como ventas tardías y el cierre no las contaría). Cuando una apertura se registra, las ventas y operaciones encoladas de ese turno reciben su id (`withRecordedCashShiftId`). **Sin operaciones de turno en el dispositivo, la cola de ventas hace exactamente lo de antes** (mismo orden, misma selección, mismas clasificaciones). Los errores de una operación de turno se clasifican aparte (`classifyCashShiftSyncError`): sin respuesta, sesión, `busy` y `CASH_SHIFT_ALREADY_OPEN` se reintentan; cualquier otra respuesta va a revisión.
- **Decisión 1 de Horacio (turno en el dispositivo):** `useMyCashShift` guarda cada carga con turno en `localStorage` (`pos:cashShift:<userId>:<storeId>`, con el id de Supabase de la sesión, el mismo de la cola; `utils/pos-cash-shift-device-storage.ts`) y la borra cuando el POS queda sin turno. Si la primera carga falla y hay copia, el POS sigue con ella (estado `error` con datos, como una recarga fallida). El diálogo de apertura guarda también la última lista de cajas de cada sucursal, para elegir caja sin conexión (con un aviso de que puede estar vieja).
- **Turno local del dispositivo:** al abrir sin conexión (o sin respuesta del servidor; la apertura en línea manda el mismo `clientReferenceId`, así una respuesta perdida no se registra dos veces) el POS sigue con un turno local (`VisibleCashShiftSummary.clientReferenceId`, `shiftId` vacío; `setLocalShift` en `useMyCashShift` y en el contexto, `cashShiftClientReferenceId` en el contexto). **Mientras exista, todo lo de ese turno pasa por la cola, también con conexión** (ventas, movimientos y cierre). Deja de existir cuando la apertura se registra como turno normal (el POS recarga el del servidor), cuando no aplica o se quita de la cola (con un aviso), o cuando se encola su cierre. Si la apertura quedó `CONFLICT`, el turno local sigue (marcado `offlineConflict`, con un aviso al cajero) hasta que se cierre: así sus ventas, movimientos y cierre van a ese turno (P2 (a)).
- **Cierre en el POS sin conexión** (turno local, navegador sin conexión, o revelar o cerrar sin respuesta): se salta el paso 3 (no hay esperado), avisa que lo esperado se calcula al subir, y el paso 5 dice que el cierre quedó guardado (sin ticket). Solo en el POS (`CloseCashShiftSource.isPos`): cerrar un turno ajeno desde la pantalla de cajas nunca se encola.
- **Movimiento en el POS sin conexión:** se encola; en un turno local aparece en su lista con un id `local:` y sin "Anular" (no hay fila en el servidor todavía). En un turno del servidor no aparece en el panel hasta que sube.
- **Panel de la cola:** sección "Operaciones de caja" arriba de las ventas (`pos-offline-cash-shift-operations.tsx`), con "Reintentar ahora" y, en revisión, "Quitar" (sin registro en el servidor: nada se grabó). El cartel de arriba cuenta también las operaciones (textos `bannerPendingItems` / `bannerReviewItems` cuando hay alguna; sin operaciones, los de siempre).
- **Archivos sumados que el plan no listaba:** `actions/sync-offline-cash-shift-operation.action.ts`, `schemas/offline-cash-shift-operation.schema.ts`, `utils/is-cash-shift-still-open.ts`, `utils/pos-cash-shift-device-storage.ts`, `utils/queue-offline-cash-shift-operation.ts`, `features/sales/data/pending-cash-shift-operations.data.ts`, `features/sales/utils/plan-offline-sync.ts`, `features/sales/utils/classify-cash-shift-sync-error.ts`, `features/sales/components/pos-offline-cash-shift-operations.tsx`; y cambios en el diálogo de apertura, el de cierre (y su hook), el de movimiento, la lista de movimientos, el contexto del POS y el checkout.
- **Tests que rompe a propósito** (anotado en la revisión de código 1): además del caso "a shift in CONFLICT" de `resolve-payment-cash-shift.test.ts`, el caso "counting the same as left (0 against 0)" de `__tests__/features/cash-registers/pos-cash-shift-components.test.tsx:303`, porque la apertura en línea ahora manda `clientReferenceId`. Los dos los actualiza la etapa de tests.
- ✅ **Cómo se cierra un `CONFLICT` cuyo cierre nunca subió** (Horacio, 2026-11-15, pregunta del implementador): opción (a), la pantalla de cajas muestra los turnos `CONFLICT` sin cerrar con "Cerrar turno" (supervisor) y el servidor permite ese cierre. Va en la próxima corrección de la etapa, junto con ocultar en el POS un turno cuyo cierre sigue en la cola.

Etapa 19 (corrección de `reviews/stage-19-code-review-1.md`, 2026-11-15):
- **Opción (a) de Horacio.** `closeCashShiftService` acepta un `CONFLICT` sin cerrar (`isCashShiftStillOpen`), lo deja `CONFLICT` y no toca `lastClosedCash`. La regla sale de un solo lugar para los tres caminos que cierran (en línea, desde la cola y sin conteo): `lockCashShiftToCloseData` (`data/close-cash-shift.data.ts`: el mismo `lockCashShiftForCloseData` de siempre más `withConflictClosedAtData`) y `getCashShiftCloseOutcome` (`utils/get-cash-shift-close-outcome.ts`: estado a escribir y si toca la caja). Las consultas de bloqueo no cambian; con un turno `OPEN` el cierre en línea hace exactamente las mismas consultas que antes. `getCashShiftForCloseAction` lee también un `CONFLICT` sin cerrar (`getOpenCashShiftSummaryByIdData` con `STILL_OPEN_CASH_SHIFT_WHERE`). Pantalla de cajas: tarjeta nueva `ConflictShiftsCard` (misma forma que la de turnos de más de 24 h) con los `CONFLICT` sin cerrar (`listUnclosedConflictCashShiftsData`), solo para supervisores y el dueño; un `CONFLICT` de más de 24 h aparece solo en esa tarjeta, no en las dos. El revelado (`revealCashShiftCloseService`) no cambió: solo lo usa el cajero de su propio turno en el POS, y el cajero de un `CONFLICT` lo cierra por la cola.
- **La carrera de la opción (a).** Si el cierre encolado del dispositivo encuentra el turno ya cerrado por otra persona (`closedByUserId` distinto del cajero: un supervisor o el cierre automático), sigue sin escribir nada, pero responde `closedElsewhere: true` y el POS muestra un aviso que queda en pantalla con el conteo y el retiro que no se registraron ("Avisale a tu supervisor"). Es lo más simple que no pisa el cierre del supervisor ni lo descarta en silencio; no queda en el historial de actividad (haría falta una acción nueva en `activity-log.constants.ts`, zona compartida).
- **Hallazgo 1 (cierre con ventas o movimientos en la cola).** En el POS, si la cola tiene ventas u operaciones del turno (`id:<shiftId>`), el cierre se encola también con conexión (`hasQueuedItemsOfCashShift`), así el plan de la ronda lo sube después de ellas. Pasa por el mismo camino que el cierre sin conexión (sin revelar ni esperado en pantalla), con sus propios textos (`offline.pendingNotice` / `offline.pendingQueued`). Además, `createOfflineCashMovementService` acepta un movimiento de un turno ya cerrado si se hizo **antes** del cierre (`createdAt < closedAt`, leídos con `getCashShiftCloseInfoData` bajo el bloqueo del turno), como una venta tardía: el movimiento queda en ese turno y se escribe un ajuste posterior en efectivo (+ ingreso, − egreso; `buildLateOfflineMovementRows`) y sale `LATE_ADJUSTMENT`. Hecho después del cierre, sigue yendo a revisión. **Sin migración:** el ajuste usa el tipo `LATE_OFFLINE_SALE` con `cashMovementId` (sin `orderId`), porque sumar un valor al enum pedía una migración que el código desplegado no sabría leer. El detalle del turno lo muestra como "Movimiento sin conexión que llegó después del cierre" (`adjustmentKinds.LATE_OFFLINE_MOVEMENT`), y el texto del aviso `LATE_ADJUSTMENT` para ese tipo pasa a "Llegó una venta sin conexión o un movimiento de caja".
- **Hallazgo 2 (movimiento sin respuesta).** Elegido: encolar solo si el navegador dice que no hay conexión. Si la acción en línea no responde con el navegador en línea, el diálogo muestra que no se sabe si se registró, recarga el turno y queda abierto con lo cargado, para que el cajero mire la lista antes de reintentar. No cambia el servidor ni la acción en línea.
- **Menores 4, 5 y 6.** `countOpenCashShiftsForStoreData` (pasar a "Sin cajas"), `cashRegisterHasOpenShiftData` (archivar una caja), `listUnalertedStaleCashShiftsData` / `claimStaleCashShiftAlertData` (aviso de 24 h) y `listStaleCashShiftsData` (tarjeta de 24 h) usan `STILL_OPEN_CASH_SHIFT_WHERE`. Archivar una caja, el aviso de 24 h y la tarjeta del inicio del dueño son flujos de cajas, pero "Sin cajas" y el aviso afectan a toda la tienda: avisarle a Arturo junto con lo de la primera vuelta.
- **Menor 9.** El cierre sin conexión limita `closedAt` a `[openedAt, ahora]`.
- **Menor 2 de la vuelta anterior.** `useMyCashShift` lee los cierres encolados del usuario en esa tienda (`listQueuedCashShiftCloseKeys`) antes de combinar la respuesta con el dispositivo, y `mergeWithDevice` descarta el turno del servidor (`id:`) o el local (`ref:`) que tenga un cierre en la cola. Si el cierre se quita de la cola o no aplica, el POS recarga y el turno vuelve a aparecer.
- **Menores 3, 7 y 8:** no se corrigen (coordinador); quedan en `HALLAZGOS.md`, y el 3 como riesgo en 4.16.
- **Vistos de paso y corregidos en la misma vuelta** (a pedido del coordinador; en `HALLAZGOS.md`; "Corregir conteo" de un `CONFLICT` cerrado se habilitó en la corrección de la revisión 2): el detalle de un turno usa `isCashShiftClosed`, así que un `CONFLICT` cerrado se ve cerrado y muestra sus ajustes ("Corregir conteo" sigue solo para `CLOSED`: el servidor rechaza un `CONFLICT` cerrado). `voidCashMovementService` trata un `CONFLICT` sin cerrar como `OPEN` y uno cerrado como `CLOSED`, leyendo `closedAt` con `withConflictClosedAtData` bajo el mismo `SHARE` del turno.

Etapa 19 (corrección de `reviews/stage-19-code-review-2.md`, 2026-11-15):
- **Hallazgo 1 (el dispositivo sigue usando un `CONFLICT` cerrado).** `getMyCashShiftAction(storeId, localClientReferenceId?)`: el POS que tiene un turno local manda su `clientReferenceId` en cada carga, y la respuesta trae `localShiftClosed` (solo si se preguntó) con `isOwnCashShiftClosedByReferenceData` (archivo nuevo: turno de esa tienda y de ese usuario con `closedAt`; uno que el servidor todavía no conoce responde `false`). La referencia se valida con `localCashShiftReferenceSchema` (UUID); una inválida se ignora. `useMyCashShift` lee el turno local **antes** de llamar a la acción (antes leía el dueño de la cola después) y `mergeWithDevice` descarta el turno local si está cerrado; el proveedor avisa con `offline.localShiftClosed` (opción nueva `onLocalShiftClosed` de `useMyCashShift`: el hook no usa traducciones porque sus tests lo montan sin `next-intl`) y el POS queda sin turno, así que en "Obligatorio" pide abrir una caja. La carga con conexión pasa al montar el POS, al abrir el panel de caja o el diálogo de cierre, con "Actualizar" y después de abrir o cerrar; no se sumó una carga periódica. La descripción de la tarjeta de conflictos suma la advertencia.
- **Hallazgo 2 (`CONFLICT` cerrado en historial y balance).** `listCashShiftsData` y `getBalanceShiftDifferencesData` filtran `status in CLOSED_CASH_SHIFT_STATUSES` (`constants/cash-registers.constants.ts`: `CLOSED`, `CONFLICT`) con `closedAt: { not: null }`; el historial suma `isConflict` a la fila (opcional en el tipo) y un `Badge` "Choque" (`history.conflict`). El filtro de cajeros ya leía todos los turnos; el detalle ya trataba un `CONFLICT` cerrado como cerrado; el aviso `CLOSE_DIFFERENCE` de ese cierre ahora lleva a un turno que está en el historial.
- **Hallazgo 3 (apertura antes que el cierre anterior).** `isWaitingOnCashShift`: una apertura espera todo cierre del mismo cajero y tienda que siga en el dispositivo, no esté en revisión y sea anterior (`outstanding` ya viene filtrado por cajero y tienda). Diálogo de apertura, elegido **avisar** (no encolar siempre): con conexión, la lista de cajas del servidor muestra la caja del turno viejo ocupada hasta que el cierre sube, así que encolar detrás daría una apertura sin su caja. `getQueuedCashShiftCloseState` (`utils/queue-offline-cash-shift-operation.ts`, tipo `QueuedCashShiftCloseState`) responde `none`, `pending` o `review`. Con `pending` el diálogo avisa `previousClosePending` y, con conexión, no envía (un `toast` con el mismo texto); sin conexión encola la apertura, que espera al cierre. Con `review` avisa `previousCloseInReview` y el botón queda deshabilitado hasta que el cajero lo reintente o lo quite. Mientras haya un cierre en la cola, el diálogo vuelve a mirar cada 3 s (y con cada evento de la cola) y recarga la lista de cajas cuando el cierre sube.
- **Hallazgo 4, opción (b) de Horacio.** `useOfflineOrderSync`: si el cierre encolado responde `closedElsewhere`, no se borra: queda `requires_review` con `metadata.error = CASH_SHIFT_CLOSE_SUPERSEDED_ERROR` (`features/sales/constants/offline-queue.ts`; no es una clave de mensaje) y la ronda lo trata como en revisión (no frena nada). El panel arma el texto `cashShiftOperations.closeSuperseded` con el conteo y el retiro del propio cierre y solo ofrece "Quitar" (reintentar daría la misma respuesta). `listQueuedCashShiftCloseKeys` y `getQueuedCashShiftCloseState` lo saltean (el turno ya está cerrado en el servidor). El `toast` del proveedor sigue, sin `duration: Infinity`.
- **Menor 5.** `createOfflineCashMovementService` busca el duplicado **antes** de decidir si el movimiento es tardío (el permiso se sigue mirando antes del duplicado, como antes); el tardío se graba con `recordedAfterReveal: false` y no lee `expectedRevealedAt`. Riesgo de relojes, en 4.16.
- **Menor 6.** `get-cash-shift-detail.data.ts` trae `cashMovementId` de cada ajuste (`CashShiftAdjustmentDetailRow.cashMovementId`, opcional) y el detalle nombra "movimiento" a un `LATE_OFFLINE_SALE` con movimiento. El aviso del tardío manda `adjustmentKind: LATE_OFFLINE_MOVEMENT_ALERT_KIND` (`'LATE_OFFLINE_MOVEMENT'`; `CashLateAdjustmentEvent.adjustmentKind` acepta ese valor además del enum) y el texto `LATE_ADJUSTMENT` tiene su rama; el de las ventas tardías volvió al de `dev`.
- **Menor 7.** `correctCashShiftCountService` lee `closedAt` con `withConflictClosedAtData` después del mismo `lockCashShiftData(… 'NO KEY UPDATE')` y decide con `isCashShiftClosed`: mismo orden de bloqueos, y un `CLOSED` hace las mismas consultas que antes. El botón "Corregir conteo" del detalle depende de `isClosed`.
- **Tests que siguen rotos a propósito:** los dos de la vuelta anterior ("a shift in CONFLICT" de `resolve-payment-cash-shift.test.ts` y "counting the same as left (0 against 0)" de `pos-cash-shift-components.test.tsx`). Ninguno nuevo.

Etapa 16 (implementación, 2026-11-17, rama `feature/cash-supplier-payments`; parte A, datos, servicios y acciones; revisada en `reviews/stage-16-code-review-1.md`):
- **Sin diferencias con el plan de 4.0 y 4.8**: los cuatro servicios y la rama con pendiente de `void-cash-movement.service.ts` toman los bloqueos en el orden de la tabla, `SET LOCAL lock_timeout = '10s'` y `STOCK_TRANSACTION_OPTIONS`; `unlinkCashMovementSupplierPaymentData` es la única escritura que toma `FOR UPDATE` (ninguna clave foránea apunta a `cash_movements`: `cash_shift_adjustments.cash_movement_id` es una columna sin relación).
- **Pagar compara `shift.registerId` con el `registerId` que le pasa la acción, no con `payment.registerId`.** Es equivalente hoy, porque la única acción (`pay-supplier-payment.action.ts`) lo lee de la base con `getSupplierPaymentLockTargetsData` y es inmutable; queda anotado como endurecimiento menor de la revisión de código (hallazgo 1).

Etapa 16 (implementación, 2026-11-17, rama `feature/cash-supplier-payments`; parte B, componentes):
- **Sin migración ni cambios de esquema.** Los textos de la interfaz ya estaban en `messages/*.json` desde la parte A; no se sumó ninguna clave.
- **Componentes nuevos en `components/supplier-payments/`:** `pending-supplier-payments-list.tsx`, `pay-supplier-payment-dialog.tsx`, `supplier-payment-form-dialog.tsx` (asignar y corregir), `cancel-supplier-payment-dialog.tsx` y `supplier-payments-table.tsx`, con `SUPPLIER_PAYMENT_ROW_GRID_CLASSNAME` en `constants/cash-registers-table.constants.ts`. La lista no lleva el título de la sección: lo pone quien la usa (el panel y el cierre ya tenían el suyo).
- **Íconos:** "Asignar pago a proveedor" usa `ReceiptText` y el "Pagar" de la tabla usa `Check` (lucide no trae `HandCoins` en la versión instalada). En la lista del POS y del cierre, "Pagar" es un botón con texto.
- **`supplierPayments.empty` no se usa:** la lista y la tabla solo se montan cuando hay pendientes, así que nunca muestran el estado vacío. La clave queda por si una pantalla futura la necesita.
- **La línea "reservados"** de la pantalla de cajas va dentro de la descripción de la fila (junto al cajero), no en una columna. En el panel del POS sale solo si el turno trae el efectivo esperado (`shift.expected`); con cierre ciego el cajero no la ve.
- **El "Pagar" de la tabla** abre `PaySupplierPaymentDialog` sin `nested`; el de la lista del POS usa el diálogo del contexto (panel) o uno anidado (cierre).
- **Atajos del POS:** `disabled` suma el panel del turno (`isPanelOpen`) a los cuatro diálogos de cajas que pedía el plan (abrir turno, cerrar, movimientos, pagar); `use-keyboard-shortcuts.ts` no se tocó.
- **`CashRegisterRowProps`** toma `CashRegistersScreenPermissions` sin `canRecordMovements` (la fila no lo usa; "Pagar" vive en la tabla).
- **Tests existentes tocados solo por props nuevas:** `cash-registers-screen.test.tsx` (`canRecordMovements`, `onAssignSupplierPayment`) y `pos-cash-movements.test.tsx` (los tres campos nuevos del contexto de diálogos).
