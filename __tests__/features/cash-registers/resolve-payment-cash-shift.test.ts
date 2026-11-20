/**
 * resolvePaymentCashShift — every row of the table in spec §4.0 ("Resolver el
 * turno de un pago"), with a fake transaction (no database).
 *
 * The fake `tx` answers the two shift reads the resolver makes (the open shift
 * of the actor, `FOR SHARE`; a shift by id, `FOR SHARE`, offline) and records
 * each call, so the tests also check what is NOT read.
 */

import { describe, expect, it } from 'bun:test';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { resolvePaymentCashShift } from '@/features/cash-registers/services/resolve-payment-cash-shift.service';
import type {
  CashActorContext,
  ResolvePaymentCashShiftInput,
  StoreCashSettingsRow,
} from '@/features/cash-registers/types/cash-registers.types';

const STORE_ID = 'store-1';
const BRANCH_ID = 'branch-1';
const OTHER_BRANCH_ID = 'branch-2';
const USER_ID = 'user-1';
const SHIFT_ID = 'shift-open';

type ShiftRow = {
  id: string;
  store_id: string;
  branch_id: string;
  register_id: string;
  status: 'OPEN' | 'CLOSED' | 'CONFLICT';
  opened_by_user_id: string;
};

function shiftRow(overrides: Partial<ShiftRow> = {}): ShiftRow {
  return { id: SHIFT_ID, store_id: STORE_ID, branch_id: BRANCH_ID, register_id: 'reg-1', status: 'OPEN', opened_by_user_id: USER_ID, ...overrides };
}

interface FakeDb {
  /** The actor's open shift (`WHERE store_id AND opened_by_user_id AND status = 'OPEN'`). */
  openShift?: ShiftRow | null;
  /** Shifts by id (`WHERE id =`). */
  byId?: Record<string, ShiftRow>;
  /** Stage 19: `closedAt` of a CONFLICT shift by id (`cashShift.findUnique({ where: { id } })`), null = unclosed. */
  closedAtById?: Record<string, Date | null>;
  /** Stage 19: shift ids by `clientReferenceId` (`cashShift.findUnique({ where: { storeId_clientReferenceId } })`). */
  byClientReference?: Record<string, string>;
}

function makeTx(db: FakeDb) {
  const calls: string[] = [];
  const tx = {
    $queryRaw: async (arg: { sql?: string; strings?: string[]; values?: unknown[] }) => {
      const sql = (arg.sql ?? arg.strings?.join('?') ?? '').replace(/\s+/g, ' ').trim();
      calls.push(sql);
      if (sql.includes("status = 'OPEN'")) return db.openShift ? [db.openShift] : [];
      if (sql.includes('FROM cash_shifts WHERE id =')) {
        const id = arg.values?.[0] as string;
        return db.byId?.[id] ? [db.byId[id]] : [];
      }
      return [];
    },
    // Stage 19: the two plain reads — the translation of a `clientReferenceId`
    // and the `closedAt` of a CONFLICT shift (`withConflictClosedAtData`)
    cashShift: {
      findUnique: async (arg: { where: { id?: string; storeId_clientReferenceId?: { storeId: string; clientReferenceId: string } } }) => {
        const byRef = arg.where.storeId_clientReferenceId;
        if (byRef) {
          calls.push(`findUnique clientReferenceId=${byRef.clientReferenceId}`);
          const id = byRef.storeId === STORE_ID ? db.byClientReference?.[byRef.clientReferenceId] : undefined;
          return id ? { id, storeId: STORE_ID, branchId: BRANCH_ID, registerId: 'reg-1', status: db.byId?.[id]?.status ?? 'OPEN', closedAt: null } : null;
        }
        calls.push(`findUnique closedAt id=${arg.where.id}`);
        return { closedAt: db.closedAtById?.[arg.where.id ?? ''] ?? null };
      },
    },
  };
  return { tx: tx as unknown as ResolvePaymentCashShiftInput['tx'], calls };
}

const settings = (mode: StoreCashSettingsRow['mode']): StoreCashSettingsRow => ({
  mode,
  closeTolerance: 0,
  blindClose: true,
  largeExpenseThreshold: null,
});

const owner: CashActorContext = { isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };
const employee: CashActorContext = { isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };

async function run(db: FakeDb, input: Partial<ResolvePaymentCashShiftInput> & Pick<ResolvePaymentCashShiftInput, 'settings' | 'channel'>) {
  const { tx, calls } = makeTx(db);
  const full: ResolvePaymentCashShiftInput = {
    tx,
    storeId: STORE_ID,
    actorUserId: USER_ID,
    actor: employee,
    hasCash: true,
    ...input,
  };
  try {
    return { result: await resolvePaymentCashShift(full), error: null as string | null, calls };
  } catch (error) {
    return { result: null, error: (error as Error).message, calls };
  }
}

const NONE = { shiftId: null, shiftStatus: null, warnings: [] };
const LINKED = { shiftId: SHIFT_ID, shiftStatus: 'OPEN' as const, warnings: [] };

describe('"Sin cajas" (and the flag off, which arrives as DISABLED)', () => {
  it.each(['POS', 'COUNTER', 'REFUND'] as const)('%s: no shift, and nothing is read', async (channel) => {
    const { result, error, calls } = await run({ openShift: shiftRow() }, { settings: settings('DISABLED'), channel, branchId: BRANCH_ID });
    expect(error).toBeNull();
    expect(result).toEqual(NONE);
    expect(calls).toHaveLength(0);
  });

  it('offline: no shift, no warning, nothing read', async () => {
    const { result, calls } = await run({}, { settings: settings('DISABLED'), channel: 'POS', offline: { expectedShiftId: 'x' } });
    expect(result).toEqual(NONE);
    expect(calls).toHaveLength(0);
  });
});

describe('online POS sale with an open shift', () => {
  it('same branch, screen agrees: linked to the shift', async () => {
    const { result } = await run({ openShift: shiftRow() }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, expectedShiftId: SHIFT_ID });
    expect(result).toEqual(LINKED);
  });

  it('takes the shift FOR SHARE and reads nothing else', async () => {
    const { calls } = await run({ openShift: shiftRow() }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('FOR SHARE');
    expect(calls[0]).not.toContain('FOR UPDATE');
  });

  it('the shift is of another branch: CASH_SHIFT_OTHER_BRANCH (also for the owner)', async () => {
    for (const actor of [employee, owner]) {
      const { error } = await run({ openShift: shiftRow({ branch_id: OTHER_BRANCH_ID }) }, { settings: settings('OPTIONAL'), channel: 'POS', actor, branchId: BRANCH_ID });
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH);
    }
  });

  it('the screen thinks another shift is open: CASH_SHIFT_CHANGED', async () => {
    const { error } = await run({ openShift: shiftRow() }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, expectedShiftId: 'an-older-shift' });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);
  });

  it('the screen thinks there is no shift (null) but there is one: CASH_SHIFT_CHANGED (stale screen, "no coincide" in the table)', async () => {
    const { error } = await run({ openShift: shiftRow() }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, expectedShiftId: null });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);
  });

  it('the screen does not say (undefined): nothing is compared', async () => {
    const { result } = await run({ openShift: shiftRow() }, { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID });
    expect(result).toEqual(LINKED);
  });
});

describe('online POS sale without a shift', () => {
  it('REQUIRED, employee: CASH_SHIFT_REQUIRED (even with card only)', async () => {
    const { error } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID, hasCash: false });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED);
  });

  it('REQUIRED, owner: "sin caja"', async () => {
    const { result, error } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'POS', actor: owner, branchId: BRANCH_ID });
    expect(error).toBeNull();
    expect(result).toEqual(NONE);
  });

  it('OPTIONAL, employee: "sin caja"', async () => {
    const { result } = await run({ openShift: null }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID });
    expect(result).toEqual(NONE);
  });

  it('OPTIONAL, the screen believed in a shift that closed meanwhile: CASH_SHIFT_CHANGED', async () => {
    const { error } = await run({ openShift: null }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, expectedShiftId: SHIFT_ID });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED);
  });

  it('OPTIONAL, the screen also thinks there is none (null): "sin caja", no rejection', async () => {
    const { result, error } = await run({ openShift: null }, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, expectedShiftId: null });
    expect(error).toBeNull();
    expect(result).toEqual(NONE);
  });

  it('REQUIRED + a stale id, employee: REQUIRED wins (shiftRequired, not changed)', async () => {
    const { error } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID, expectedShiftId: SHIFT_ID });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED);
  });
});

describe('later payment ("Registrar pago", COUNTER)', () => {
  it('with an open shift: linked, with no branch or id comparison', async () => {
    const { result } = await run(
      { openShift: shiftRow({ branch_id: OTHER_BRANCH_ID }) },
      { settings: settings('REQUIRED'), channel: 'COUNTER', branchId: BRANCH_ID, expectedShiftId: 'ignored' },
    );
    expect(result).toEqual(LINKED);
  });

  it('REQUIRED, no shift, cash, employee: CASH_SHIFT_REQUIRED_FOR_CASH', async () => {
    const { error } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'COUNTER', hasCash: true });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
  });

  it('REQUIRED, no shift, card only, employee: allowed, "sin caja"', async () => {
    const { result, error } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'COUNTER', hasCash: false });
    expect(error).toBeNull();
    expect(result).toEqual(NONE);
  });

  it('REQUIRED, no shift, cash, owner: "sin caja"', async () => {
    const { result } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'COUNTER', actor: owner, hasCash: true });
    expect(result).toEqual(NONE);
  });

  it('OPTIONAL, no shift, cash, employee: "sin caja" (P3 b)', async () => {
    const { result, error } = await run({ openShift: null }, { settings: settings('OPTIONAL'), channel: 'COUNTER', hasCash: true });
    expect(error).toBeNull();
    expect(result).toEqual(NONE);
  });
});

describe('local refund from the drawer (REFUND)', () => {
  it('with an open shift: linked, no comparison', async () => {
    const { result } = await run({ openShift: shiftRow({ branch_id: OTHER_BRANCH_ID }) }, { settings: settings('OPTIONAL'), channel: 'REFUND' });
    expect(result).toEqual(LINKED);
  });

  it.each(['OPTIONAL', 'REQUIRED'] as const)('%s, no shift, cash, employee: CASH_SHIFT_REQUIRED_FOR_CASH', async (mode) => {
    const { error } = await run({ openShift: null }, { settings: settings(mode), channel: 'REFUND', hasCash: true });
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH);
  });

  it.each(['OPTIONAL', 'REQUIRED'] as const)('%s, no shift, cash, owner: "sin caja"', async (mode) => {
    const { result, error } = await run({ openShift: null }, { settings: settings(mode), channel: 'REFUND', actor: owner, hasCash: true });
    expect(error).toBeNull();
    expect(result).toEqual(NONE);
  });

  it('no shift, not cash, employee: "sin caja"', async () => {
    const { result } = await run({ openShift: null }, { settings: settings('REQUIRED'), channel: 'REFUND', hasCash: false });
    expect(result).toEqual(NONE);
  });
});

describe('offline replay (never throws)', () => {
  const offlineWith = (expectedShiftId: string | null) => ({ expectedShiftId });

  it('its own open shift: linked, as open', async () => {
    const { result, calls } = await run(
      { byId: { [SHIFT_ID]: shiftRow() } },
      { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
    );
    expect(result).toEqual(LINKED);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('FOR SHARE');
  });

  it('its own shift already closed: linked, as closed (the caller writes the adjustment)', async () => {
    const { result } = await run(
      { byId: { [SHIFT_ID]: shiftRow({ status: 'CLOSED' }) } },
      { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
    );
    expect(result).toEqual({ shiftId: SHIFT_ID, shiftStatus: 'CLOSED', warnings: [] });
  });

  it('a shift of another branch of the same store: linked anyway, no warning (the money went in that drawer)', async () => {
    const { result } = await run(
      { byId: { [SHIFT_ID]: shiftRow({ branch_id: OTHER_BRANCH_ID }) } },
      { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
    );
    expect(result).toEqual(LINKED);
  });

  it('the open-shift-of-actor query is not even run when the device sent an id', async () => {
    const { calls } = await run(
      { openShift: shiftRow(), byId: { [SHIFT_ID]: shiftRow() } },
      { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
    );
    expect(calls.some((sql) => sql.includes("status = 'OPEN'"))).toBe(false);
  });

  it.each([
    ['a shift the server does not know', {}],
    ['a shift of another person', { byId: { [SHIFT_ID]: shiftRow({ opened_by_user_id: 'someone-else' }) } }],
    ['a shift of another store', { byId: { [SHIFT_ID]: shiftRow({ store_id: 'store-2' }) } }],
    // Stage 19 (P2 (a)): a CONFLICT shift of ANOTHER person still does not take the sale
    ['a CONFLICT shift of another person', { byId: { [SHIFT_ID]: shiftRow({ status: 'CONFLICT', opened_by_user_id: 'someone-else' }) } }],
  ] as const)('%s: "sin caja" + CASH_SHIFT_UNKNOWN (REQUIRED or not, owner or not)', async (_label, db) => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      for (const actor of [employee, owner]) {
        const { result, error } = await run(db as FakeDb, { settings: settings(mode), channel: 'POS', actor, branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) });
        expect(error).toBeNull();
        expect(result).toEqual({ shiftId: null, shiftStatus: null, warnings: [{ code: 'CASH_SHIFT_UNKNOWN' }] });
      }
    }
  });

  // Stage 19 (spec §4.16, P2 (a)): a CONFLICT shift ("choque sin conexión")
  // now takes the sales of its device. Before stage 19 it answered
  // CASH_SHIFT_UNKNOWN (the old "a shift in CONFLICT" case, broken on purpose).
  it('its own CONFLICT shift not closed yet: linked, as open (its close will count the sale)', async () => {
    const { result, calls } = await run(
      { byId: { [SHIFT_ID]: shiftRow({ status: 'CONFLICT' }) }, closedAtById: { [SHIFT_ID]: null } },
      { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
    );
    expect(result).toEqual(LINKED);
    // SHARE first, then the plain read of closedAt under that lock
    expect(calls[0]).toContain('FOR SHARE');
    expect(calls[1]).toBe(`findUnique closedAt id=${SHIFT_ID}`);
  });

  it('its own CONFLICT shift already closed: linked, as closed (the caller writes the late adjustment)', async () => {
    const { result } = await run(
      { byId: { [SHIFT_ID]: shiftRow({ status: 'CONFLICT' }) }, closedAtById: { [SHIFT_ID]: new Date('2026-11-15T10:00:00Z') } },
      { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
    );
    expect(result).toEqual({ shiftId: SHIFT_ID, shiftStatus: 'CLOSED', warnings: [] });
  });

  it('an OPEN or CLOSED shift never makes the extra closedAt read', async () => {
    for (const status of ['OPEN', 'CLOSED'] as const) {
      const { calls } = await run(
        { byId: { [SHIFT_ID]: shiftRow({ status }) } },
        { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(SHIFT_ID) },
      );
      expect(calls).toHaveLength(1);
    }
  });

  describe('a shift opened without connection, sent as its clientReferenceId (stage 19)', () => {
    const REF = '3f2b8c1e-5d4a-4e9b-8c7d-6a5b4c3d2e1f';
    const offlineWithRef = { expectedShiftId: null, expectedShiftClientReferenceId: REF };

    it('a known reference is translated to its shift BEFORE the SHARE lock, and the sale is linked', async () => {
      const { result, calls } = await run(
        { byClientReference: { [REF]: SHIFT_ID }, byId: { [SHIFT_ID]: shiftRow() } },
        { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWithRef },
      );
      expect(result).toEqual(LINKED);
      expect(calls[0]).toBe(`findUnique clientReferenceId=${REF}`);
      expect(calls[1]).toContain('FOR SHARE');
      expect(calls.some((sql) => sql.includes('FOR UPDATE'))).toBe(false);
    });

    it('a reference translated to a CONFLICT shift of this person: linked (P2 (a))', async () => {
      const { result } = await run(
        { byClientReference: { [REF]: SHIFT_ID }, byId: { [SHIFT_ID]: shiftRow({ status: 'CONFLICT' }) } },
        { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWithRef },
      );
      expect(result).toEqual(LINKED);
    });

    it('a reference the server does not know (its opening was not recorded): "sin caja" + CASH_SHIFT_UNKNOWN, no lock', async () => {
      const { result, error, calls } = await run(
        {},
        { settings: settings('REQUIRED'), channel: 'POS', actor: employee, branchId: BRANCH_ID, offline: offlineWithRef },
      );
      expect(error).toBeNull();
      expect(result).toEqual({ shiftId: null, shiftStatus: null, warnings: [{ code: 'CASH_SHIFT_UNKNOWN' }] });
      expect(calls).toEqual([`findUnique clientReferenceId=${REF}`]);
    });

    it('a reference of a shift of another person: "sin caja" + CASH_SHIFT_UNKNOWN', async () => {
      const { result } = await run(
        { byClientReference: { [REF]: SHIFT_ID }, byId: { [SHIFT_ID]: shiftRow({ opened_by_user_id: 'someone-else' }) } },
        { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWithRef },
      );
      expect(result).toEqual({ shiftId: null, shiftStatus: null, warnings: [{ code: 'CASH_SHIFT_UNKNOWN' }] });
    });

    it('an id sent with the reference wins: no translation', async () => {
      const { result, calls } = await run(
        { byId: { [SHIFT_ID]: shiftRow() } },
        { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: { expectedShiftId: SHIFT_ID, expectedShiftClientReferenceId: REF } },
      );
      expect(result).toEqual(LINKED);
      expect(calls.some((sql) => sql.includes('clientReferenceId'))).toBe(false);
    });
  });

  it('no id, REQUIRED, employee: "sin caja" + CASH_SHIFT_MISSING', async () => {
    const { result, error } = await run({}, { settings: settings('REQUIRED'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(null) });
    expect(error).toBeNull();
    expect(result).toEqual({ shiftId: null, shiftStatus: null, warnings: [{ code: 'CASH_SHIFT_MISSING' }] });
  });

  it('no id, REQUIRED, owner: "sin caja", no warning', async () => {
    const { result } = await run({}, { settings: settings('REQUIRED'), channel: 'POS', actor: owner, branchId: BRANCH_ID, offline: offlineWith(null) });
    expect(result).toEqual(NONE);
  });

  it('no id, OPTIONAL, employee: "sin caja", no warning, nothing read', async () => {
    const { result, calls } = await run({}, { settings: settings('OPTIONAL'), channel: 'POS', branchId: BRANCH_ID, offline: offlineWith(null) });
    expect(result).toEqual(NONE);
    expect(calls).toHaveLength(0);
  });
});
