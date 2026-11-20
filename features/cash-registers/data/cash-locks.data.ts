import { Prisma, type CashMovementCategory, type SupplierPaymentStatus } from '@prisma/client';

import type {
  LockedCashRegister,
  LockedCashShift,
  LockedCashShiftForClose,
  LockedSupplierPayment,
} from '@/features/cash-registers/types/cash-registers.types';

/**
 * Cash Locks Data
 *
 * THE LOCK ORDER FOR EVERYTHING THAT WRITES CASH REGISTERS, SHIFTS, MOVEMENTS
 * OR SUPPLIER PAYMENTS (spec §4.0, agent-os/specs/2026-11-10-cajas/spec.md).
 *
 * Every path that writes something of cash registers takes, in this order
 * and BEFORE any INSERT, the ones it needs:
 *
 *   store (KEY SHARE; only the store's own cash settings, 4.1, take it NO KEY
 *          UPDATE or FOR UPDATE, and that is the first thing they do)
 *     → employee-acceptance advisory (only accepting an invitation:
 *       employee_accept:<storeId>:<userId>)
 *     → employee (store_employees: SHARE on opening a shift; NO KEY UPDATE on
 *       removals, editing permissions and accepting an invitation)
 *     → order (FOR UPDATE; only the sales paths, as today)
 *     → branch (KEY SHARE, lockOpenBranchForStockData)
 *     → branch's-cash-registers advisory (only creating, renaming, archiving a
 *       register, and ensureMainCashRegisterData)
 *     → register (NO KEY UPDATE | SHARE)
 *     → shift (NO KEY UPDATE | SHARE)
 *     → supplier payment, movement to void (NO KEY UPDATE)
 *     → sale number (advisory) → variants → stock → lots   (only the sale, as today)
 *     → new rows
 *
 * Per path, with what it takes (the foreign keys it inserts, in brackets, are
 * covered by what is to their left):
 *
 * | Path | Order |
 * |---|---|
 * | Settings (4.1) | store FOR UPDATE if it moves to DISABLED, else NO KEY UPDATE → count shifts → upsert [store] |
 * | Create register (4.2) | store → branch → advisory → insert [store, branch] |
 * | Rename, archive register (4.2) | store → branch → advisory → register NO KEY UPDATE |
 * | ensureMainCashRegisterData | store → branch → advisory → insert |
 * | Open (4.3) | store → employee SHARE (not the owner) → branch → register NO KEY UPDATE → insert the shift [store, branch, register] |
 * | Reveal (4.5) | store → shift NO KEY UPDATE |
 * | Close (4.5) | store → register NO KEY UPDATE → shift NO KEY UPDATE → totals [shift] → closing withdrawal [store, register, shift] → register |
 * | Close without a count (4.5) | same as close, without the withdrawal; in removals, after the employee |
 * | Correct a count (4.6) | store → shift NO KEY UPDATE → insert [shift] |
 * | Movement (4.7) | store → shift SHARE → insert [store, register, shift] |
 * | Void a movement (4.7) | store → shift SHARE → movement NO KEY UPDATE → (the expense of a paid supplier payment) payment NO KEY UPDATE → (plain read of the payment's register `deletedAt`; archived → reject, P5) → (closed shift) adjustment [shift] |
 * | Assign a supplier payment without a contribution (4.8) | store → (read the mode) → branch → register SHARE → insert the pending payment [store, register] |
 * | Assign a supplier payment with a contribution (4.8) | store → (read the mode) → branch → register NO KEY UPDATE → read the register's open shift (plain read, `OPEN` only: all openings wait on the register) → with a shift: shift SHARE → inserts [store, register, shift]; without one: inserts [store, register] → register (lastClosedCash += amount) |
 * | Correct, cancel a supplier payment (4.8) | store → payment NO KEY UPDATE |
 * | Pay a supplier payment (4.8) | store → (read the register's open shift, `OPEN` only) → shift SHARE → payment NO KEY UPDATE → expense [store, register, shift, payment] → update of the payment |
 * | Withdraw cash (4.17) | store → register NO KEY UPDATE → withdrawal [store, register] → register |
 * | Contribute cash (4.17) | store → branch KEY SHARE → register NO KEY UPDATE → income [store, register] → register |
 * | Off-drawer expense (4.15) | store → branch KEY SHARE (lockOpenBranchForStockData, only if branchId is given) → insert [store, branch] |
 * | Void an off-drawer expense (4.15) | store → update of the expense (the UPDATE's own NO KEY UPDATE) |
 * | POS sale (4.9) | store → branches (as today) → shift SHARE → sale number → … → payments [order, shift] → late adjustment [shift] |
 * | Record a payment, change method, void a payment (4.9) | order → shift SHARE → payment/adjustments [order, shift] → (collection) stock, as today |
 * | Local refund, return the deposit (4.10) | order → shift SHARE → refund [order, shift] → (stock return) as today |
 * | MP_REVERSAL adjustment (4.11) | order (already held) → … → shift SHARE → adjustment [shift] |
 * | Remove an employee, leave, remove "Operar caja" (4.12) | store → employee NO KEY UPDATE → (has a shift) register → shift → close without a count → update the employee |
 * | Accept an invitation (4.12) | store → advisory employee_accept:<storeId>:<userId> → employee NO KEY UPDATE by store and user (if there is a row) → active: reject, and after the rollback, in a separate statement, the invitation moves to CANCELLED if still PENDING; otherwise, employee upsert and invitation update, as today |
 * | Archive a branch (4.12) | store KEY SHARE (new) → branches FOR UPDATE (as today) → … → registers NO KEY UPDATE (archive them) |
 * | Close a store (4.12) | store FOR UPDATE (as today) → read shifts and registers, without locking |
 * | Auto-close a store (4.12) | first, one transaction per open shift: store → register → shift → close without a count; then today's transaction (store FOR UPDATE), which does not touch cash registers |
 *
 * Why there is no cycle: see spec §4.0 "Por qué no hay ciclo". In short —
 * register, shift and pending supplier payment are only ever taken NO KEY
 * UPDATE or SHARE, never FOR UPDATE, so an INSERT that takes them KEY SHARE
 * through its foreign key never waits; the store and the branch are the only
 * rows anything takes FOR UPDATE, and every cash path takes them first (store)
 * or before the register (branch); the shift is a leaf for sales paths (never
 * followed by a branch, variant or stock lock); the employee goes before the
 * register wherever it is taken, and no sales path takes it.
 *
 * NO cash-registers path ever takes `cash_registers`, `cash_shifts`,
 * `cash_supplier_payments`, `cash_movements` or `store_employees` FOR UPDATE —
 * only NO KEY UPDATE or SHARE. The one exception to "nothing in FOR UPDATE" is
 * the STORE in the settings path (4.1) when it moves to DISABLED, which is the
 * first thing that path does.
 *
 * Every one of these transactions runs `SET LOCAL lock_timeout = '10s'` and
 * `STOCK_TRANSACTION_OPTIONS` (features/global/constants/transaction.constants.ts).
 * If the lock wait times out, the error is `errors.cashRegisters.busy`.
 *
 * The store paths are the exception. Archiving a branch (plain, and transferring the main one) uses
 * `STOCK_TRANSACTION_OPTIONS` with no `SET LOCAL` of its own (`lib/prisma.ts` already sets the 10 s timeout on every
 * connection). Closing a store, and the store's own transaction of the automatic close, keep Prisma's default
 * options. The automatic close's per-shift transactions go through `runCashLifecycleTransactionData`, which does run
 * `SET LOCAL lock_timeout = '10s'` and `STOCK_TRANSACTION_OPTIONS`.
 *
 * See also `features/stores/data/lock-branches-for-stock.data.ts`, whose
 * `lockOpenBranchForStockData` this module reuses for the branch lock.
 */

type CashRowLockMode = 'NO KEY UPDATE' | 'SHARE';

function forClause(mode: CashRowLockMode) {
  return mode === 'SHARE' ? Prisma.sql`FOR SHARE` : Prisma.sql`FOR NO KEY UPDATE`;
}

/** The store, `FOR KEY SHARE` — the same lock `create-order-transaction.service.ts` takes. First thing every cash path does. */
export async function lockStoreForCashData(tx: Prisma.TransactionClient, storeId: string): Promise<void> {
  await tx.$queryRaw(Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR KEY SHARE`);
}

/**
 * The store, with the lock mode the settings path needs (spec §4.1, hallazgo
 * 18) — the ONE cash-registers path allowed to take the store `FOR UPDATE`:
 * `FOR UPDATE` when the save moves the mode to `DISABLED` (same pattern as
 * `delete-store.service.ts:99` — a shift opening in progress, which takes the
 * store `KEY SHARE`, waits here and the settings save then sees it),
 * `FOR NO KEY UPDATE` for any other save (two saves order against each other
 * without ever blocking a sale, which only ever takes `KEY SHARE`).
 */
export async function lockStoreForCashSettingsData(
  tx: Prisma.TransactionClient,
  storeId: string,
  movingToDisabled: boolean,
): Promise<void> {
  await tx.$queryRaw(
    movingToDisabled
      ? Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR UPDATE`
      : Prisma.sql`SELECT id FROM stores WHERE id = ${storeId} FOR NO KEY UPDATE`,
  );
}

/**
 * The acting employee's row, `FOR SHARE` — opening a shift (4.3), not the
 * owner. No row (no longer an active employee) → `null`: the caller rejects
 * with `errors.cashRegisters.forbidden`.
 */
export async function lockActiveCashOperatorData(
  tx: Prisma.TransactionClient,
  storeId: string,
  userId: string,
): Promise<{ id: string; canOperate: boolean } | null> {
  const rows = await tx.$queryRaw<{ id: string; can_operate_cash_register: boolean }[]>(Prisma.sql`
    SELECT id, can_operate_cash_register FROM store_employees
    WHERE store_id = ${storeId} AND user_id = ${userId} AND is_active
    FOR SHARE
  `);
  if (rows.length === 0) return null;
  return { id: rows[0].id, canOperate: rows[0].can_operate_cash_register };
}

/**
 * The employee's row by id, `FOR NO KEY UPDATE` — removals and editing
 * permissions (4.12). Enough columns for those paths to decide whether an
 * open shift needs to close.
 */
export async function lockStoreEmployeeForCashData(
  tx: Prisma.TransactionClient,
  employeeId: string,
): Promise<{ id: string; storeId: string; userId: string; isActive: boolean; canOperateCashRegister: boolean } | null> {
  const rows = await tx.$queryRaw<
    { id: string; store_id: string; user_id: string; is_active: boolean; can_operate_cash_register: boolean }[]
  >(Prisma.sql`
    SELECT id, store_id, user_id, is_active, can_operate_cash_register
    FROM store_employees WHERE id = ${employeeId}
    FOR NO KEY UPDATE
  `);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    storeId: row.store_id,
    userId: row.user_id,
    isActive: row.is_active,
    canOperateCashRegister: row.can_operate_cash_register,
  };
}

/**
 * Advisory lock that serializes accepting an invitation for one person at one
 * store (`employee_accept:<storeId>:<userId>`), taken BEFORE the `SELECT` on
 * `store_employees` by user (4.12; spec §4.0, hallazgo 3 of the review 3): a
 * never-before employee has no row to lock, and two `PENDING` invitations to
 * the same mail accepted at once would both pass the "not already active"
 * check before either row exists — this advisory makes the second wait for
 * the first to commit, so its own re-read already sees the active row.
 */
export async function lockEmployeeAcceptanceAdvisoryData(
  tx: Prisma.TransactionClient,
  storeId: string,
  userId: string,
): Promise<void> {
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`employee_accept:${storeId}:${userId}`}))`);
}

/**
 * The employee's row by store + user, `FOR NO KEY UPDATE` — accepting an
 * invitation (4.12), after the advisory above. No row → `null`: the person
 * was never an employee of this store (and the advisory above already covers
 * one arriving at the same time).
 */
export async function lockStoreEmployeeByUserForCashData(
  tx: Prisma.TransactionClient,
  storeId: string,
  userId: string,
): Promise<{ id: string; isActive: boolean } | null> {
  const rows = await tx.$queryRaw<{ id: string; is_active: boolean }[]>(Prisma.sql`
    SELECT id, is_active FROM store_employees
    WHERE store_id = ${storeId} AND user_id = ${userId}
    FOR NO KEY UPDATE
  `);
  if (rows.length === 0) return null;
  return { id: rows[0].id, isActive: rows[0].is_active };
}

/**
 * Advisory lock on a branch's cash registers (`cash_registers:<branchId>`),
 * the same pattern as `insert-store-invitation.data.ts`'s per-store advisory.
 * Serializes creating, renaming, archiving a register and
 * `ensureMainCashRegisterData` on the same branch, so the "name taken" and
 * "last active register" checks of §4.2 never race.
 */
export async function lockBranchCashRegistersAdvisoryData(tx: Prisma.TransactionClient, branchId: string): Promise<void> {
  await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${`cash_registers:${branchId}`}))`);
}

/**
 * One cash register, `FOR NO KEY UPDATE` (whoever writes it: open, close,
 * archive, rename, withdraw, contribute) or `FOR SHARE` (whoever needs it to
 * not be archived, opened or closed meanwhile: assigning a supplier payment
 * without a contribution). `null` when there is no such row.
 */
export async function lockCashRegisterData(
  tx: Prisma.TransactionClient,
  registerId: string,
  mode: CashRowLockMode,
): Promise<LockedCashRegister | null> {
  const rows = await tx.$queryRaw<
    { id: string; store_id: string; branch_id: string; name: string; last_closed_cash: Prisma.Decimal; deleted_at: Date | null }[]
  >(Prisma.sql`
    SELECT id, store_id, branch_id, name, last_closed_cash, deleted_at
    FROM cash_registers WHERE id = ${registerId}
    ${forClause(mode)}
  `);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    storeId: row.store_id,
    branchId: row.branch_id,
    name: row.name,
    lastClosedCash: row.last_closed_cash.toNumber(),
    deletedAt: row.deleted_at,
  };
}

/**
 * One shift, `FOR NO KEY UPDATE` (closing, revealing, correcting, closing
 * without a count) or `FOR SHARE` (whoever writes payments, refunds,
 * movements or adjustments against it). `null` when there is no such row.
 */
export async function lockCashShiftData(
  tx: Prisma.TransactionClient,
  shiftId: string,
  mode: CashRowLockMode,
): Promise<LockedCashShift | null> {
  const rows = await tx.$queryRaw<
    { id: string; store_id: string; branch_id: string; register_id: string; status: 'OPEN' | 'CLOSED' | 'CONFLICT'; opened_by_user_id: string }[]
  >(Prisma.sql`
    SELECT id, store_id, branch_id, register_id, status, opened_by_user_id
    FROM cash_shifts WHERE id = ${shiftId}
    ${forClause(mode)}
  `);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    storeId: row.store_id,
    branchId: row.branch_id,
    registerId: row.register_id,
    status: row.status,
    openedByUserId: row.opened_by_user_id,
  };
}

/**
 * One shift with the extra fields the close flow needs (spec §4.5), `FOR NO
 * KEY UPDATE` — closing, revealing. Spares `closeCashShiftService` and
 * `revealCashShiftCloseService` a second read: `openingCountedCash`,
 * `revealedCountedCash` and `expectedRevealedAt` can't change while this lock
 * is held. `null` when there is no such row.
 */
export async function lockCashShiftForCloseData(
  tx: Prisma.TransactionClient,
  shiftId: string,
): Promise<LockedCashShiftForClose | null> {
  const rows = await tx.$queryRaw<
    {
      id: string;
      store_id: string;
      branch_id: string;
      register_id: string;
      status: 'OPEN' | 'CLOSED' | 'CONFLICT';
      opened_by_user_id: string;
      opening_counted_cash: Prisma.Decimal;
      revealed_counted_cash: Prisma.Decimal | null;
      expected_revealed_at: Date | null;
    }[]
  >(Prisma.sql`
    SELECT id, store_id, branch_id, register_id, status, opened_by_user_id,
           opening_counted_cash, revealed_counted_cash, expected_revealed_at
    FROM cash_shifts WHERE id = ${shiftId}
    FOR NO KEY UPDATE
  `);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    storeId: row.store_id,
    branchId: row.branch_id,
    registerId: row.register_id,
    status: row.status,
    openedByUserId: row.opened_by_user_id,
    openingCountedCash: row.opening_counted_cash.toNumber(),
    revealedCountedCash: row.revealed_counted_cash ? row.revealed_counted_cash.toNumber() : null,
    expectedRevealedAt: row.expected_revealed_at,
  };
}

/**
 * The actor's own open shift at this store, `FOR SHARE` — used by
 * `resolvePaymentCashShift` (sales, counter payments, local refunds). If it
 * waits on a close, Postgres (READ COMMITTED) re-evaluates the `WHERE` on the
 * new row version: an already-closed shift never comes back.
 */
export async function lockOpenShiftOfUserData(
  tx: Prisma.TransactionClient,
  storeId: string,
  userId: string,
): Promise<LockedCashShift | null> {
  const rows = await tx.$queryRaw<
    { id: string; store_id: string; branch_id: string; register_id: string; status: 'OPEN' | 'CLOSED' | 'CONFLICT'; opened_by_user_id: string }[]
  >(Prisma.sql`
    SELECT id, store_id, branch_id, register_id, status, opened_by_user_id
    FROM cash_shifts WHERE store_id = ${storeId} AND opened_by_user_id = ${userId} AND status = 'OPEN'
    FOR SHARE
  `);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    storeId: row.store_id,
    branchId: row.branch_id,
    registerId: row.register_id,
    status: row.status,
    openedByUserId: row.opened_by_user_id,
  };
}

/**
 * A supplier payment, `FOR NO KEY UPDATE` (correcting, cancelling, paying it,
 * voiding its expense, 4.8). `status`, `assignedAmount` and `supplierName`
 * come along so the services decide and log without a second read. `null`
 * when there is no such row.
 */
export async function lockSupplierPaymentData(tx: Prisma.TransactionClient, id: string): Promise<LockedSupplierPayment | null> {
  const rows = await tx.$queryRaw<
    { id: string; store_id: string; register_id: string; status: SupplierPaymentStatus; assigned_amount: Prisma.Decimal; supplier_name: string }[]
  >(Prisma.sql`
    SELECT id, store_id, register_id, status, assigned_amount, supplier_name FROM cash_supplier_payments WHERE id = ${id}
    FOR NO KEY UPDATE
  `);
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: row.id,
    storeId: row.store_id,
    registerId: row.register_id,
    status: row.status,
    assignedAmount: row.assigned_amount.toNumber(),
    supplierName: row.supplier_name,
  };
}

/**
 * A movement, `FOR NO KEY UPDATE` (voiding it, 4.7). `category` decides
 * whether it is voidable at all (`CLOSING_WITHDRAWAL` never is). `null` when
 * there is no such row.
 */
export async function lockCashMovementData(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<{
  id: string;
  storeId: string;
  shiftId: string | null;
  category: CashMovementCategory;
  voidedAt: Date | null;
  supplierPaymentId: string | null;
} | null> {
  const rows = await tx.$queryRaw<
    {
      id: string;
      store_id: string;
      shift_id: string | null;
      category: CashMovementCategory;
      voided_at: Date | null;
      supplier_payment_id: string | null;
    }[]
  >(Prisma.sql`
    SELECT id, store_id, shift_id, category, voided_at, supplier_payment_id FROM cash_movements WHERE id = ${id}
    FOR NO KEY UPDATE
  `);
  if (rows.length === 0) return null;
  return {
    id: rows[0].id,
    storeId: rows[0].store_id,
    shiftId: rows[0].shift_id,
    category: rows[0].category,
    voidedAt: rows[0].voided_at,
    supplierPaymentId: rows[0].supplier_payment_id,
  };
}
