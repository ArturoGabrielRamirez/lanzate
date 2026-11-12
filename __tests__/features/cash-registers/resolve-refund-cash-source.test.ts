/**
 * resolveRefundCashSource — every branch of spec §4.10 (stage 8a), with a fake
 * transaction (no database).
 *
 * The fake `tx` answers the settings read and the open-shift read (`FOR SHARE`)
 * and records each call, so the tests also check what is NOT read.
 *
 * - No actor, store outside the release flag, or `DISABLED`: `null/null`, and
 *   what the client sent is ignored.
 * - Otherwise `cashSource` is required (`REFUND_CASH_SOURCE_REQUIRED`).
 * - `OUTSIDE_DRAWER`: no shift is looked at.
 * - `CASH_DRAWER`: the refunder's open shift; none: employee rejected
 *   (`SHIFT_REQUIRED_FOR_CASH`, in `OPTIONAL` and `REQUIRED`), owner "sin caja".
 */

import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { resolveRefundCashSource } from '@/features/cash-registers/services/resolve-refund-cash-source.service';
import type { CashActorContext, ResolveRefundCashSourceInput } from '@/features/cash-registers/types/cash-registers.types';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const OUTSIDE_STORE_ID = 'a-real-store-outside-the-flag';
const USER_ID = 'user-1';
const SHIFT_ID = 'shift-open';

const employee: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const owner: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

type Mode = 'DISABLED' | 'OPTIONAL' | 'REQUIRED';

function makeTx(db: { mode: Mode | null; openShift: boolean }) {
  const calls: string[] = [];
  const tx = {
    storeCashSettings: {
      findUnique: async () => {
        calls.push('storeCashSettings.findUnique');
        return db.mode ? { mode: db.mode, closeTolerance: new Prisma.Decimal(0), blindClose: true, largeExpenseThreshold: null } : null;
      },
    },
    $queryRaw: async (arg: { sql?: string }) => {
      const sql = (arg.sql ?? '').replace(/\s+/g, ' ').trim();
      calls.push(sql);
      return db.openShift ? [{ id: SHIFT_ID, store_id: STORE_ID, branch_id: 'branch-1', register_id: 'reg-1', status: 'OPEN', opened_by_user_id: USER_ID }] : [];
    },
  };
  return { tx: tx as unknown as ResolveRefundCashSourceInput['tx'], calls };
}

async function run(
  db: { mode: Mode | null; openShift?: boolean },
  input: Partial<Omit<ResolveRefundCashSourceInput, 'tx'>>,
) {
  const { tx, calls } = makeTx({ mode: db.mode, openShift: db.openShift ?? false });
  try {
    const result = await resolveRefundCashSource({ tx, storeId: STORE_ID, actorUserId: USER_ID, actor: employee, ...input });
    return { result, error: null as string | null, calls };
  } catch (error) {
    return { result: null, error: (error as Error).message, calls };
  }
}

const AS_BEFORE = { cashSource: null, cashShiftId: null };
const isShiftRead = (call: string) => call.includes('cash_shifts');

describe('resolveRefundCashSource: todo queda como antes', () => {
  it('without an actor (the system, a caller outside cash registers): nothing is read, null/null', async () => {
    const { result, error, calls } = await run({ mode: 'REQUIRED', openShift: true }, { actor: undefined, cashSource: 'CASH_DRAWER' });

    expect(error).toBeNull();
    expect(result).toEqual(AS_BEFORE);
    expect(calls).toEqual([]);
  });

  it('a store outside the release flag: nothing is read, null/null, even with the row saying REQUIRED', async () => {
    const { result, error, calls } = await run({ mode: 'REQUIRED', openShift: true }, { storeId: OUTSIDE_STORE_ID, cashSource: 'CASH_DRAWER' });

    expect(error).toBeNull();
    expect(result).toEqual(AS_BEFORE);
    // The settings row is read (that is where the flag is applied) but no shift is
    expect(calls.some(isShiftRead)).toBe(false);
  });

  it('"Sin cajas" (DISABLED): null/null, the cashSource the client sent is ignored and no shift is read', async () => {
    for (const cashSource of ['CASH_DRAWER', 'OUTSIDE_DRAWER', null, undefined] as const) {
      const { result, error, calls } = await run({ mode: 'DISABLED', openShift: true }, { cashSource });

      expect(error).toBeNull();
      expect(result).toEqual(AS_BEFORE);
      expect(calls.some(isShiftRead)).toBe(false);
    }
  });

  it('a store with no settings row at all behaves as DISABLED', async () => {
    const { result, error } = await run({ mode: null, openShift: true }, { cashSource: 'CASH_DRAWER' });

    expect(error).toBeNull();
    expect(result).toEqual(AS_BEFORE);
  });
});

describe('resolveRefundCashSource: el cashSource es obligatorio con cajas', () => {
  it('OPTIONAL and REQUIRED without cashSource: REFUND_CASH_SOURCE_REQUIRED, no shift read', async () => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      for (const cashSource of [null, undefined]) {
        const { result, error, calls } = await run({ mode, openShift: true }, { cashSource });

        expect(result).toBeNull();
        expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
        expect(calls.some(isShiftRead)).toBe(false);
      }
    }
  });

  it('also for the owner', async () => {
    const { error } = await run({ mode: 'OPTIONAL' }, { actor: owner, cashSource: null });

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REFUND_CASH_SOURCE_REQUIRED);
  });
});

describe('resolveRefundCashSource: fuera del cajón', () => {
  it('OUTSIDE_DRAWER: cashShiftId null and no shift is looked at, with or without an open shift, in any mode', async () => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      for (const openShift of [true, false]) {
        const { result, error, calls } = await run({ mode, openShift }, { cashSource: 'OUTSIDE_DRAWER' });

        expect(error).toBeNull();
        expect(result).toEqual({ cashSource: 'OUTSIDE_DRAWER', cashShiftId: null });
        expect(calls.some(isShiftRead)).toBe(false);
      }
    }
  });
});

describe('resolveRefundCashSource: desde el cajón', () => {
  it('with the refunder\'s open shift: that shift, taken FOR SHARE (the money leaves today, from the current shift)', async () => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      const { result, error, calls } = await run({ mode, openShift: true }, { cashSource: 'CASH_DRAWER' });

      expect(error).toBeNull();
      expect(result).toEqual({ cashSource: 'CASH_DRAWER', cashShiftId: SHIFT_ID });
      const shiftReads = calls.filter(isShiftRead);
      expect(shiftReads).toHaveLength(1);
      expect(shiftReads[0]).toContain('FOR SHARE');
      expect(shiftReads[0]).not.toContain('FOR UPDATE');
    }
  });

  it('an employee without an open shift is rejected with SHIFT_REQUIRED_FOR_CASH, in OPTIONAL and in REQUIRED', async () => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      const { result, error } = await run({ mode, openShift: false }, { cashSource: 'CASH_DRAWER' });

      expect(result).toBeNull();
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
    }
  });

  it('the owner without an open shift refunds "sin caja": cashSource kept, cashShiftId null', async () => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      const { result, error } = await run({ mode, openShift: false }, { actor: owner, cashSource: 'CASH_DRAWER' });

      expect(error).toBeNull();
      expect(result).toEqual({ cashSource: 'CASH_DRAWER', cashShiftId: null });
    }
  });

  it('the owner with an open shift of their own uses it', async () => {
    const { result } = await run({ mode: 'REQUIRED', openShift: true }, { actor: owner, cashSource: 'CASH_DRAWER' });

    expect(result).toEqual({ cashSource: 'CASH_DRAWER', cashShiftId: SHIFT_ID });
  });
});
