/**
 * lockShiftForPaymentChange — R6 (spec §4.9; stage 8a), with a fake transaction
 * (no database).
 *
 * - No shift on the payment ("sin caja") or the row is gone: `null`, nothing
 *   asked beyond the lookup.
 * - OPEN shift: its cashier, the owner or a supervisor; anyone else
 *   `SHIFT_PAYMENT_LOCKED`.
 * - CLOSED shift: only the owner or a supervisor (`SHIFT_CLOSED_PAYMENT_LOCKED`,
 *   also for the shift's own cashier) with a non-blank `reason`
 *   (`ADJUSTMENT_REASON_REQUIRED`); the caller then writes the adjustment.
 * - The shift is always taken FOR SHARE.
 */

import { describe, expect, it } from 'bun:test';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { lockShiftForPaymentChange } from '@/features/cash-registers/services/lock-shift-for-payment-change.service';
import type { CashActorContext, LockShiftForPaymentChangeInput } from '@/features/cash-registers/types/cash-registers.types';

const SHIFT_ID = 'shift-1';
const CASHIER_ID = 'cashier-1';

const cashier: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const supervisor: CashActorContext = { ...cashier, isSupervisor: true };
const owner: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
/** Someone who may touch payments (`can_update_orders`) but nothing about registers. */
const noCashRights: CashActorContext = { isOwner: false, canOperate: false, canRecordMovements: false, isSupervisor: false };

function makeTx(shift: { status: 'OPEN' | 'CLOSED' | 'CONFLICT' } | null) {
  const calls: string[] = [];
  const tx = {
    $queryRaw: async (arg: { sql?: string }) => {
      calls.push((arg.sql ?? '').replace(/\s+/g, ' ').trim());
      return shift
        ? [{ id: SHIFT_ID, store_id: 'store-1', branch_id: 'branch-1', register_id: 'reg-1', status: shift.status, opened_by_user_id: CASHIER_ID }]
        : [];
    },
  };
  return { tx: tx as unknown as LockShiftForPaymentChangeInput['tx'], calls };
}

async function run(
  shift: { status: 'OPEN' | 'CLOSED' | 'CONFLICT' } | null,
  input: Partial<LockShiftForPaymentChangeInput> & Pick<LockShiftForPaymentChangeInput, 'actorUserId'>,
) {
  const { tx, calls } = makeTx(shift);
  try {
    const result = await lockShiftForPaymentChange({ tx, cashShiftId: SHIFT_ID, ...input });
    return { result, error: null as string | null, calls };
  } catch (error) {
    return { result: null, error: (error as Error).message, calls };
  }
}

describe('lockShiftForPaymentChange: sin caja', () => {
  it('a payment without a shift returns null and asks nothing', async () => {
    for (const cashShiftId of [null, undefined]) {
      const { result, error, calls } = await run({ status: 'CLOSED' }, { actorUserId: CASHIER_ID, actor: cashier, cashShiftId });

      expect(error).toBeNull();
      expect(result).toBeNull();
      expect(calls).toEqual([]);
    }
  });

  it('a shift row that no longer exists returns null (the path goes on as before)', async () => {
    const { result, error } = await run(null, { actorUserId: CASHIER_ID, actor: cashier });

    expect(error).toBeNull();
    expect(result).toBeNull();
  });
});

describe('lockShiftForPaymentChange: turno abierto', () => {
  it('takes the shift FOR SHARE, never FOR UPDATE', async () => {
    const { calls } = await run({ status: 'OPEN' }, { actorUserId: CASHIER_ID, actor: cashier });

    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('FROM cash_shifts WHERE id =');
    expect(calls[0]).toContain('FOR SHARE');
    expect(calls[0]).not.toContain('FOR UPDATE');
  });

  it('its own cashier may, and no adjustment is needed (closed: false)', async () => {
    const { result, error } = await run({ status: 'OPEN' }, { actorUserId: CASHIER_ID, actor: cashier });

    expect(error).toBeNull();
    expect(result).toEqual({ shiftId: SHIFT_ID, closed: false });
  });

  it('a supervisor and the owner may, even if they are not the cashier', async () => {
    for (const actor of [supervisor, owner]) {
      const { result, error } = await run({ status: 'OPEN' }, { actorUserId: 'someone-else', actor });

      expect(error).toBeNull();
      expect(result).toEqual({ shiftId: SHIFT_ID, closed: false });
    }
  });

  it("another cashier (or an employee with no cash rights) is rejected with SHIFT_PAYMENT_LOCKED", async () => {
    for (const actor of [cashier, noCashRights]) {
      const { result, error } = await run({ status: 'OPEN' }, { actorUserId: 'another-cashier', actor });

      expect(result).toBeNull();
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
    }
  });

  it('with no actor context only the shift\'s own cashier may', async () => {
    expect((await run({ status: 'OPEN' }, { actorUserId: CASHIER_ID })).error).toBeNull();
    expect((await run({ status: 'OPEN' }, { actorUserId: 'other' })).error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_PAYMENT_LOCKED);
  });

  it('a reason is not asked for while the shift is open', async () => {
    const { error } = await run({ status: 'OPEN' }, { actorUserId: CASHIER_ID, actor: cashier, reason: undefined });

    expect(error).toBeNull();
  });
});

describe('lockShiftForPaymentChange: turno cerrado', () => {
  it('a supervisor with a reason may: closed true, so the caller writes the adjustments', async () => {
    const { result, error } = await run({ status: 'CLOSED' }, { actorUserId: 'supervisor-1', actor: supervisor, reason: 'Era tarjeta' });

    expect(error).toBeNull();
    expect(result).toEqual({ shiftId: SHIFT_ID, closed: true });
  });

  it('the owner with a reason may', async () => {
    const { result, error } = await run({ status: 'CLOSED' }, { actorUserId: 'owner-1', actor: owner, reason: 'Corrección' });

    expect(error).toBeNull();
    expect(result).toEqual({ shiftId: SHIFT_ID, closed: true });
  });

  it("the shift's own cashier is rejected with SHIFT_CLOSED_PAYMENT_LOCKED (a closed shift is the supervisor's)", async () => {
    const { result, error } = await run({ status: 'CLOSED' }, { actorUserId: CASHIER_ID, actor: cashier, reason: 'Era tarjeta' });

    expect(result).toBeNull();
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
  });

  it('no actor context: rejected as a cashier would be', async () => {
    expect((await run({ status: 'CLOSED' }, { actorUserId: CASHIER_ID, reason: 'x' })).error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
  });

  it('the permission is checked before the reason: a cashier without a reason gets the permission error', async () => {
    const { error } = await run({ status: 'CLOSED' }, { actorUserId: CASHIER_ID, actor: cashier });

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CLOSED_PAYMENT_LOCKED);
  });

  it('a supervisor without a reason is rejected with ADJUSTMENT_REASON_REQUIRED: null, undefined, empty and blank', async () => {
    for (const reason of [undefined, null, '', '   ']) {
      const { result, error } = await run({ status: 'CLOSED' }, { actorUserId: 'supervisor-1', actor: supervisor, reason });

      expect(result).toBeNull();
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);
    }
  });

  it('the owner without a reason is rejected too (the owner always can, but never without saying why)', async () => {
    const { error } = await run({ status: 'CLOSED' }, { actorUserId: 'owner-1', actor: owner });

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.ADJUSTMENT_REASON_REQUIRED);
  });

  it('also takes the shift FOR SHARE, once', async () => {
    const { calls } = await run({ status: 'CLOSED' }, { actorUserId: 'supervisor-1', actor: supervisor, reason: 'x' });

    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('FOR SHARE');
  });
});
