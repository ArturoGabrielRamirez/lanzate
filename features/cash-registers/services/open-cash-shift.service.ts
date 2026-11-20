import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockActiveCashOperatorData, lockCashRegisterData, lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { getOpenCashShiftIdOfUserData } from '@/features/cash-registers/data/get-open-cash-shift-id-of-user.data';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';
import { listOpenableRegistersData } from '@/features/cash-registers/data/list-openable-registers.data';
import {
  createCashShiftData,
  findCashShiftByClientReferenceData,
  getLastClosedShiftData,
} from '@/features/cash-registers/data/open-cash-shift.data';
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service';
import type {
  OfflineCashShiftOperationResult,
  OpenCashShiftActor,
  OpenCashShiftInput,
  OpenCashShiftResult,
  OpenOfflineCashShiftInput,
} from '@/features/cash-registers/types/cash-registers.types';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { lockOpenBranchForStockData } from '@/features/stores/data/lock-branches-for-stock.data';
import { prisma } from '@/lib/prisma';

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Open Cash Shift Service
 *
 * Spec §4.3. Lock order (§4.0, "Abrir"):
 *   store KEY SHARE → (getStoreCashSettingsData, after the store, never
 *   before — hallazgo 4 of review 2) → employee SHARE (not the owner) →
 *   branch KEY SHARE → register NO KEY UPDATE → insert [store, branch, register]
 *
 * - Re-checks `can_operate_cash_register` for a non-owner INSIDE the
 *   transaction (hallazgo 6): closes the race against a removal or against
 *   losing the permission in between the action's own check and here.
 * - "Register in use" is read explicitly, under the register's own lock, right
 *   after taking it (so a second opener of the SAME register sees the first
 *   one's shift once it commits). Two openings of the SAME PERSON on
 *   DIFFERENT registers aren't serialized by anything here — that race is
 *   caught by the `cash_shifts_one_open_per_user_idx` unique index, and
 *   `actionWrapper` translates its `P2002` to `CASH_SHIFT_ALREADY_OPEN`
 *   (spec §3.4).
 */
export async function openCashShiftService(input: OpenCashShiftInput, actor: OpenCashShiftActor): Promise<OpenCashShiftResult> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const settings = await getStoreCashSettingsData(tx, input.storeId);
    if (settings.mode === 'DISABLED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);

    if (!actor.isOwner) {
      const operator = await lockActiveCashOperatorData(tx, input.storeId, actor.userId);
      if (!operator || !operator.canOperate) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.deletedAt || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    // Re-read under the register's own lock: a second opener of this same
    // register waited here and now sees the first one's shift (spec §4.3).
    const openable = await listOpenableRegistersData(input.storeId, input.branchId, tx);
    const chosen = openable.find((candidate) => candidate.id === input.registerId);
    if (!chosen || chosen.status === 'PLAN_BLOCKED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    if (chosen.status === 'IN_USE') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_IN_USE);

    const openingExpectedCash = register.lastClosedCash;
    const openingDifference = round2(input.countedCash - openingExpectedCash);
    if (openingDifference !== 0 && !input.differenceReason?.trim()) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.OPENING_REASON_REQUIRED);
    }

    const previousShift = await getLastClosedShiftData(tx, input.registerId);

    const shift = await createCashShiftData(tx, {
      storeId: input.storeId,
      branchId: input.branchId,
      registerId: input.registerId,
      openedByUserId: actor.userId,
      openingExpectedCash,
      openingCountedCash: input.countedCash,
      openingDifferenceReason: openingDifference !== 0 ? input.differenceReason!.trim() : null,
      previousShiftId: previousShift?.id ?? null,
      clientReferenceId: input.clientReferenceId ?? null,
    });

    return {
      shiftId: shift.id,
      registerId: input.registerId,
      registerName: register.name,
      branchId: input.branchId,
      openedAt: shift.openedAt,
      openingExpectedCash,
      openingCountedCash: input.countedCash,
      openingDifference,
    };
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit (same convention as addOrderPaymentService's fireLog).
  notifyCashEvent({
    kind: 'SHIFT_OPENED',
    storeId: input.storeId,
    actorUserId: actor.userId,
    shiftId: result.shiftId,
    openingDifference: result.openingDifference,
  });

  return result;
}

const NOT_APPLIED: OfflineCashShiftOperationResult = { applied: false, shiftId: null, conflict: false };

/**
 * Open Offline Cash Shift Service
 *
 * Spec §4.16 (stage 19): an opening the POS made without connection, uploaded
 * from the queue. Same lock order as the online opening (§4.0, "Abrir"):
 *   store KEY SHARE → (mode, after the store) → employee SHARE (not the
 *   owner) → branch KEY SHARE → register NO KEY UPDATE → insert
 *
 * Differences with the online opening:
 * - Idempotent by `clientReferenceId` (unique per store): an opening already
 *   recorded answers what it was, before any other check (a retry after a
 *   lost answer must not fail on a rule that changed since), and again under
 *   the register's lock (two uploads of the same opening wait there).
 * - "Sin cajas" when it arrives: not recorded, and no error (`applied: false`)
 *   — the queue drops it and the shift's sales go "sin caja" (§4.16).
 * - A clash (the register already has an open shift, or the person already
 *   has one at the store) is not rejected: the opening is recorded as
 *   `CONFLICT` — it never occupies the register nor counts as the person's
 *   open shift (the partial indexes filter `OPEN`) — and the owner and
 *   supervisors get `OFFLINE_OPEN_CONFLICT` (P2 (a)).
 * - The device could not know the real expected cash: a difference does not
 *   need a reason (one given is kept). `openedAt` is the device time, never
 *   later than now.
 * - Two offline openings of the same person on two registers at the same
 *   time still meet the `cash_shifts_one_open_per_user_idx` index:
 *   `CASH_SHIFT_ALREADY_OPEN`, which the queue retries; the retry sees the
 *   other one open and records this one as `CONFLICT`.
 * - Errors a retry cannot fix (no permission, branch or register gone,
 *   register blocked by the plan) are thrown as online: the queue sends the
 *   opening to review.
 */
export async function openOfflineCashShiftService(
  input: OpenOfflineCashShiftInput,
  actor: OpenCashShiftActor,
): Promise<OfflineCashShiftOperationResult> {
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, input.storeId);

    const recorded = await findCashShiftByClientReferenceData(tx, input.storeId, input.clientReferenceId);
    if (recorded) return { result: recordedResult(recorded.id, recorded.status), created: null };

    const settings = await getStoreCashSettingsData(tx, input.storeId);
    if (settings.mode === 'DISABLED') return { result: NOT_APPLIED, created: null };

    if (!actor.isOwner) {
      const operator = await lockActiveCashOperatorData(tx, input.storeId, actor.userId);
      if (!operator || !operator.canOperate) throw new Error(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    }

    const branchOpen = await lockOpenBranchForStockData(tx, input.branchId);
    if (!branchOpen) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    const register = await lockCashRegisterData(tx, input.registerId, 'NO KEY UPDATE');
    if (!register || register.deletedAt || register.storeId !== input.storeId || register.branchId !== input.branchId) {
      throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }

    // A second upload of this same opening waited on the register: it sees the first one now
    const repeated = await findCashShiftByClientReferenceData(tx, input.storeId, input.clientReferenceId);
    if (repeated) return { result: recordedResult(repeated.id, repeated.status), created: null };

    const openable = await listOpenableRegistersData(input.storeId, input.branchId, tx);
    const chosen = openable.find((candidate) => candidate.id === input.registerId);
    if (!chosen || chosen.status === 'PLAN_BLOCKED') throw new Error(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    const personOpenShiftId = await getOpenCashShiftIdOfUserData(tx, input.storeId, actor.userId);
    const conflict = chosen.status === 'IN_USE' || personOpenShiftId !== null;

    const openingExpectedCash = register.lastClosedCash;
    const openingDifference = round2(input.countedCash - openingExpectedCash);
    // A conflict did not take the register over from its previous cashier: no "pase de caja"
    const previousShift = conflict ? null : await getLastClosedShiftData(tx, input.registerId);
    const now = new Date();

    const shift = await createCashShiftData(tx, {
      storeId: input.storeId,
      branchId: input.branchId,
      registerId: input.registerId,
      openedByUserId: actor.userId,
      openingExpectedCash,
      openingCountedCash: input.countedCash,
      openingDifferenceReason: input.differenceReason?.trim() || null,
      previousShiftId: previousShift?.id ?? null,
      clientReferenceId: input.clientReferenceId,
      status: conflict ? 'CONFLICT' : 'OPEN',
      openedAt: input.openedAt.getTime() > now.getTime() ? now : input.openedAt,
    });

    return {
      result: { applied: true, shiftId: shift.id, conflict },
      created: { shiftId: shift.id, conflict, openingDifference },
    };
  }, STOCK_TRANSACTION_OPTIONS);

  // Fire-and-forget, after the commit, only for an opening this call recorded
  if (outcome.created) {
    notifyCashEvent({
      kind: 'SHIFT_OPENED',
      storeId: input.storeId,
      actorUserId: actor.userId,
      shiftId: outcome.created.shiftId,
      // A conflict's opening difference is against a register it never had: not alerted
      openingDifference: outcome.created.conflict ? 0 : outcome.created.openingDifference,
    });
    if (outcome.created.conflict) {
      notifyCashEvent({
        kind: 'OFFLINE_OPEN_CONFLICT',
        storeId: input.storeId,
        actorUserId: actor.userId,
        shiftId: outcome.created.shiftId,
      });
    }
  }

  return outcome.result;
}

/** The answer for an opening that was already recorded (a retry, or a second upload). */
function recordedResult(shiftId: string, status: 'OPEN' | 'CLOSED' | 'CONFLICT'): OfflineCashShiftOperationResult {
  return { applied: true, shiftId, conflict: status === 'CONFLICT' };
}
