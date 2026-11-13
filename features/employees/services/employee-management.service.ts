/**
 * Employee Management Service
 *
 * Business logic for editing and removing store employees.
 *
 * Editing, removing and leaving run in one transaction that follows the cash
 * registers lock order (agent-os/specs/2026-11-10-cajas/spec.md §4.0, §4.12;
 * JSDoc of features/cash-registers/data/cash-locks.data.ts):
 *
 *   store KEY SHARE → employee NO KEY UPDATE → (plain read of the person's
 *   open shift) → register → shift → close without a count → update the employee
 *
 * so no removal — and no edit that takes "Operar caja" away — leaves an open
 * shift behind. Opening a shift takes the same employee row `FOR SHARE`, which
 * conflicts with the `NO KEY UPDATE` here: one of the two waits for the other.
 */

import { CashShiftCloseKind } from '@prisma/client';
import React from 'react';

import { lockStoreEmployeeForCashData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { getOpenCashShiftIdOfUserData } from '@/features/cash-registers/data/get-open-cash-shift-id-of-user.data';
import { autoCloseCashShiftService } from '@/features/cash-registers/services/auto-close-cash-shift.service';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type { AutoClosedShiftOfEmployee } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/features/core';
import { getEmployeeDiffSnapshotData } from '@/features/employees/data/get-employee-diff-snapshot.data';
import {
  softDeleteStoreEmployeeData,
  updateStoreEmployeeData,
} from '@/features/employees/data/update-store-employee.data';
import { cancelPendingInvitationsByUserData } from '@/features/employees/data/update-store-invitation.data';
import type { EditEmployeePayload } from '@/features/employees/types/employee.types';
import { StoreEmployeeRemovedEmail } from '@/features/global/components/email-templates/StoreEmployeeRemovedEmail';
import { EMPLOYEE_DIFF_FIELDS } from '@/features/global/constants/activity-diff-fields.constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { getChangedFields, toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';

import type { Prisma, StoreEmployee } from '@prisma/client';

/**
 * Store KEY SHARE → employee NO KEY UPDATE, the first two locks of every
 * employee lifecycle path (spec §4.0). Throws `notFound` when the row is gone
 * or belongs to another store.
 */
async function lockEmployeeForLifecycle(tx: Prisma.TransactionClient, storeId: string, employeeId: string) {
  await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

  await lockStoreForCashData(tx, storeId);

  const employee = await lockStoreEmployeeForCashData(tx, employeeId);
  if (!employee || employee.storeId !== storeId) throw new Error('errors.employees.notFound');

  return employee;
}

/**
 * Closes the person's open shift at this store without a count, if there is
 * one. The shift is read without a lock: it is stable, because every opening
 * of that person waits on the employee row the caller already holds (spec
 * §4.0, point 6). `autoCloseCashShiftService` takes register → shift and
 * re-reads the status, so a shift a supervisor closed meanwhile is a no-op.
 */
async function autoCloseOpenShiftOfEmployee(
  tx: Prisma.TransactionClient,
  storeId: string,
  cashierUserId: string,
  closeKind: CashShiftCloseKind,
): Promise<AutoClosedShiftOfEmployee | null> {
  const openShiftId = await getOpenCashShiftIdOfUserData(tx, storeId, cashierUserId);
  if (!openShiftId) return null;

  const closed = await autoCloseCashShiftService(tx, openShiftId, closeKind);
  return closed ? { closed, cashierUserId } : null;
}

/** Fire-and-forget, after the commit (same convention as `openCashShiftService`). */
function notifyShiftAutoClosed(storeId: string, actorUserId: string, autoClosed: AutoClosedShiftOfEmployee | null): void {
  if (!autoClosed) return;

  notifyCashEvent({
    kind: 'SHIFT_AUTO_CLOSED',
    storeId,
    actorUserId,
    shiftId: autoClosed.closed.shiftId,
    closeKind: autoClosed.closed.closeKind,
    cashierUserId: autoClosed.cashierUserId,
    closingExpectedCash: autoClosed.closed.closingExpectedCash,
  });
}

/**
 * Deactivates the employee and, in the same transaction, closes their open
 * shift with `AUTO_EMPLOYEE_DEACTIVATED` (spec §4.12: removing and leaving).
 */
async function deactivateEmployeeClosingShift(
  employeeId: string,
  storeId: string,
  actorUserId: string,
): Promise<void> {
  const autoClosed = await prisma.$transaction(async (tx) => {
    const employee = await lockEmployeeForLifecycle(tx, storeId, employeeId);

    const closedShift = await autoCloseOpenShiftOfEmployee(
      tx,
      storeId,
      employee.userId,
      CashShiftCloseKind.AUTO_EMPLOYEE_DEACTIVATED,
    );

    await softDeleteStoreEmployeeData(employeeId, tx);

    return closedShift;
  }, STOCK_TRANSACTION_OPTIONS);

  notifyShiftAutoClosed(storeId, actorUserId, autoClosed);
}

export async function editEmployeeService(
  employeeId: string,
  payload: EditEmployeePayload,
  userId: string,
  storeId: string,
): Promise<StoreEmployee> {
  const { before, updated, autoClosed } = await prisma.$transaction(async (tx) => {
    const employee = await lockEmployeeForLifecycle(tx, storeId, employeeId);

    // The "before" is read under the lock, so the diff is against what this edit actually replaces.
    const snapshot = await getEmployeeDiffSnapshotData(employeeId, tx);

    // S8: "Operar caja" going from true to false closes the person's open shift without a count.
    const losesOperateCash = employee.canOperateCashRegister && payload.can_operate_cash_register === false;
    const closedShift = losesOperateCash
      ? await autoCloseOpenShiftOfEmployee(tx, storeId, employee.userId, CashShiftCloseKind.AUTO_PERMISSION_REMOVED)
      : null;

    const saved = await updateStoreEmployeeData(employeeId, payload, tx);

    return { before: snapshot, updated: saved, autoClosed: closedShift };
  }, STOCK_TRANSACTION_OPTIONS);

  notifyShiftAutoClosed(storeId, userId, autoClosed);

  const changed = getChangedFields(before, payload as unknown as Record<string, unknown>, EMPLOYEE_DIFF_FIELDS);

  insertActivityLog({
    userId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_UPDATED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employeeId,
    detail: toFieldsChangedDetail(changed),
  }).catch((e) => console.error('[editEmployeeService] Log error:', e));

  return updated;
}

export async function removeEmployeeService(
  employeeId: string,
  actorUserId: string,
  storeId: string,
  removedEmployeeUserId: string,
  removedEmployeeEmail: string,
  removedEmployeeName: string,
  storeName: string,
  removerName: string,
): Promise<void> {
  await deactivateEmployeeClosingShift(employeeId, storeId, actorUserId);

  await cancelPendingInvitationsByUserData(removedEmployeeUserId, storeId);

  sendEmail({
    to: removedEmployeeEmail,
    subject: `Ya no sos parte del equipo de ${storeName}`,
    react: React.createElement(StoreEmployeeRemovedEmail, {
      employeeName: removedEmployeeName,
      storeName,
      removerName,
    }),
  }).catch((e) => console.error('[removeEmployeeService] Email error:', e));

  insertActivityLog({
    userId: actorUserId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_REMOVED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employeeId,
  }).catch((e) => console.error('[removeEmployeeService] Log error:', e));
}

/**
 * The employee leaves the store on their own (`leaveStoreAction`): the same
 * transaction as a removal (spec §4.12, "Renunciar"), with the leaver as the
 * actor. The mail to the owner, the invitations and the activity log stay in
 * the action, as before.
 */
export async function leaveStoreService(employeeId: string, storeId: string, userId: string): Promise<void> {
  await deactivateEmployeeClosingShift(employeeId, storeId, userId);
}
