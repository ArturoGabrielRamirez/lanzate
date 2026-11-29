/**
 * Stage 13 actions — who may list, correct and close someone else's shift
 * (cash registers stage 13; spec §4.6, §6.3, §7, §4.18)
 *
 * Without a database: auth, the store access context, the shift reads and the
 * services are mocked. The store access guard is the REAL one
 * (`requireStoreAccessForAction`), fed by a mocked access context, so each
 * case exercises the real permission check:
 * - `listCashShiftsAction`, `correctCashShiftCountAction` and
 *   `getCashShiftForCloseAction` need `can_supervise_cash_registers`; the
 *   owner always passes; a cashier (only "Operar caja") is rejected before
 *   any read or write;
 * - a store outside the release flag answers NOT_AVAILABLE;
 * - `getCashShiftForCloseAction` answers the sums without the blind filter
 *   (whoever closes someone else's shift always sees the expected, S2) and
 *   SHIFT_NOT_OPEN when the shift is not open anymore;
 * - `correctCashShiftCountAction` revalidates the detail and the screen.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import type { CashShiftSummary } from '@/features/cash-registers/types/cash-registers.types';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const OUTSIDE_STORE_ID = 'store-outside-the-flag';

let isOwner = false;
let permissions: Record<string, boolean> = {};
let shiftStoreId: string | null = STORE_ID;
let openShift: CashShiftSummary | null = null;

const revalidated: string[] = [];
mock.module('next/cache', () => ({
  revalidatePath: (path: string) => {
    revalidated.push(path);
  },
  revalidateTag: () => {},
}));
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'viewer-1', email: 'viewer@test.com' } }),
}));

function accessContext(storeId: string) {
  const store = { id: storeId, isEnabled: true, deletedAt: null };
  if (isOwner) return { store, isOwner: true, permissions: null };
  return {
    store,
    isOwner: false,
    permissions: {
      can_operate_cash_register: false,
      can_record_cash_movements: false,
      can_supervise_cash_registers: false,
      ...permissions,
    },
  };
}
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData: async (storeId: string) => accessContext(storeId),
  getStoreAccessContextData: async () => accessContext(STORE_ID),
}));
mock.module('@/features/cash-registers/data/get-cash-shift-lock-targets.data', () => ({
  getCashShiftLockTargetsData: async () => (shiftStoreId ? { storeId: shiftStoreId, branchId: 'branch-1', registerId: 'register-1' } : null),
}));
const getOpenCashShiftSummaryByIdData = mock(async () => openShift);
mock.module('@/features/cash-registers/data/get-cash-shift-summary.data', () => ({
  getOpenCashShiftSummaryByIdData,
  getCashShiftSummaryData: async () => null,
}));
mock.module('@/features/cash-registers/data/get-store-cash-settings.data', () => ({
  getStoreCashSettingsData: async () => ({ mode: 'OPTIONAL', closeTolerance: 0, blindClose: true, largeExpenseThreshold: null }),
}));
mock.module('@/lib/prisma', () => ({ prisma: {} }));

const listCashShiftsService = mock(async (input: Record<string, unknown>) => {
  void input;
  return { rows: [], total: 0 };
});
mock.module('@/features/cash-registers/services/list-cash-shifts.service', () => ({ listCashShiftsService }));
const correctCashShiftCountService = mock(async (input: { shiftId: string; correctedCountedCash: number }) => ({
  correctionId: 'correction-1',
  shiftId: input.shiftId,
  previousCountedCash: 1000,
  correctedCountedCash: input.correctedCountedCash,
}));
mock.module('@/features/cash-registers/services/correct-cash-shift-count.service', () => ({ correctCashShiftCountService }));

const { listCashShiftsAction } = await import('@/features/cash-registers/actions/list-cash-shifts.action');
const { correctCashShiftCountAction } = await import('@/features/cash-registers/actions/correct-cash-shift-count.action');
const { getCashShiftForCloseAction } = await import('@/features/cash-registers/actions/get-cash-shift-for-close.action');
const { CASH_REGISTERS_SCREEN_ROUTE_PATTERN, CASH_SHIFT_DETAIL_ROUTE_PATTERN } = await import(
  '@/features/cash-registers/constants/cash-registers-routes.constants'
);

/** The full summary (`CashShiftSummary`): what a supervisor gets, sums included. */
const SUMMARY = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-12T12:00:00Z'),
  salesCount: 3,
  movements: [],
  pendingSupplierPayments: [],
  expected: { cash: 4200, otherMethods: [] },
  collectedByMethod: [],
  movementsTotal: { income: 0, expense: 0 },
} as unknown as CashShiftSummary;

const asCashier = () => {
  isOwner = false;
  permissions = { can_operate_cash_register: true, can_record_cash_movements: true };
};
const asSupervisor = () => {
  isOwner = false;
  permissions = { can_operate_cash_register: true, can_supervise_cash_registers: true };
};
const asOwner = () => {
  isOwner = true;
  permissions = {};
};

beforeEach(() => {
  asCashier();
  shiftStoreId = STORE_ID;
  openShift = SUMMARY;
  revalidated.length = 0;
  listCashShiftsService.mockClear();
  correctCashShiftCountService.mockClear();
  getOpenCashShiftSummaryByIdData.mockClear();
});

describe('listCashShiftsAction (historial)', () => {
  it('a cashier without "Supervisar cajas" is rejected and nothing is read', async () => {
    const result = await listCashShiftsAction({ storeId: STORE_ID });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION);
    expect(listCashShiftsService).not.toHaveBeenCalled();
  });

  it('a supervisor reads it, with the filters validated (empty → null, default page and size)', async () => {
    asSupervisor();
    const result = await listCashShiftsAction({ storeId: STORE_ID, branchId: '', registerId: 'register-1', from: '2026-11-01', to: '' });
    expect(result.hasError).toBe(false);
    expect(listCashShiftsService).toHaveBeenCalledTimes(1);
    expect(listCashShiftsService.mock.calls[0][0]).toMatchObject({
      storeId: STORE_ID,
      branchId: null,
      registerId: 'register-1',
      cashierUserId: null,
      from: '2026-11-01',
      to: null,
      page: 1,
      pageSize: 10,
    });
  });

  it('the owner always passes', async () => {
    asOwner();
    const result = await listCashShiftsAction({ storeId: STORE_ID });
    expect(result.hasError).toBe(false);
  });

  it('a store outside the release flag: NOT_AVAILABLE', async () => {
    asOwner();
    const result = await listCashShiftsAction({ storeId: OUTSIDE_STORE_ID });
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(listCashShiftsService).not.toHaveBeenCalled();
  });

  it('a page size above the cap is rejected by the schema', async () => {
    asOwner();
    const result = await listCashShiftsAction({ storeId: STORE_ID, pageSize: 500 });
    expect(result.hasError).toBe(true);
    expect(listCashShiftsService).not.toHaveBeenCalled();
  });
});

describe('correctCashShiftCountAction (corregir conteo)', () => {
  const VALID = { shiftId: 'shift-1', correctedCountedCash: 1500, reason: 'se contó mal' };

  it('a cashier without "Supervisar cajas" is rejected and nothing is written', async () => {
    const result = await correctCashShiftCountAction(VALID);
    expect(result.hasError).toBe(true);
    expect(correctCashShiftCountService).not.toHaveBeenCalled();
  });

  it('a supervisor corrects: the service gets the shift\'s store and a supervisor actor; detail and screen revalidate', async () => {
    asSupervisor();
    const result = await correctCashShiftCountAction(VALID);
    expect(result.hasError).toBe(false);
    expect(result.payload).toMatchObject({ previousCountedCash: 1000, correctedCountedCash: 1500 });

    const [input, actor] = correctCashShiftCountService.mock.calls[0] as unknown as [Record<string, unknown>, Record<string, unknown>];
    expect(input).toEqual({ shiftId: 'shift-1', storeId: STORE_ID, correctedCountedCash: 1500, reason: 'se contó mal' });
    expect(actor).toMatchObject({ userId: 'viewer-1', isSupervisor: true, isOwner: false });
    expect(revalidated).toEqual([CASH_SHIFT_DETAIL_ROUTE_PATTERN, CASH_REGISTERS_SCREEN_ROUTE_PATTERN]);
  });

  it('the owner always passes', async () => {
    asOwner();
    const result = await correctCashShiftCountAction(VALID);
    expect(result.hasError).toBe(false);
    const actor = (correctCashShiftCountService.mock.calls[0] as unknown as [unknown, Record<string, unknown>])[1];
    expect(actor).toMatchObject({ isOwner: true, isSupervisor: true });
  });

  it('a shift that does not exist: SHIFT_NOT_FOUND', async () => {
    asOwner();
    shiftStoreId = null;
    const result = await correctCashShiftCountAction(VALID);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND);
    expect(correctCashShiftCountService).not.toHaveBeenCalled();
  });

  it('a shift of a store outside the release flag: NOT_AVAILABLE', async () => {
    asOwner();
    shiftStoreId = OUTSIDE_STORE_ID;
    const result = await correctCashShiftCountAction(VALID);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(correctCashShiftCountService).not.toHaveBeenCalled();
  });

  it('an empty reason or a negative count never reaches the service', async () => {
    asOwner();
    expect((await correctCashShiftCountAction({ ...VALID, reason: '   ' })).hasError).toBe(true);
    expect((await correctCashShiftCountAction({ ...VALID, correctedCountedCash: -1 })).hasError).toBe(true);
    expect(correctCashShiftCountService).not.toHaveBeenCalled();
  });
});

describe('getCashShiftForCloseAction (cerrar un turno ajeno)', () => {
  it('a cashier without "Supervisar cajas" cannot read someone else\'s shift', async () => {
    const result = await getCashShiftForCloseAction('shift-1');
    expect(result.hasError).toBe(true);
    expect(getOpenCashShiftSummaryByIdData).not.toHaveBeenCalled();
  });

  it('a supervisor gets the full summary with the expected (no blind filter, S2) and isSupervisor', async () => {
    asSupervisor();
    const result = await getCashShiftForCloseAction('shift-1');
    expect(result.hasError).toBe(false);
    expect(result.payload?.isSupervisor).toBe(true);
    expect(result.payload?.settings.blindClose).toBe(true);
    // The sums go out even under a blind close
    expect(result.payload?.shift).toMatchObject({ expected: { cash: 4200 } });
    expect(getOpenCashShiftSummaryByIdData).toHaveBeenCalledWith(STORE_ID, 'shift-1');
  });

  it('the owner always passes', async () => {
    asOwner();
    const result = await getCashShiftForCloseAction('shift-1');
    expect(result.payload).toMatchObject({ isOwner: true, isSupervisor: true });
  });

  it('a shift that is not open anymore: SHIFT_NOT_OPEN', async () => {
    asOwner();
    openShift = null;
    const result = await getCashShiftForCloseAction('shift-1');
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
  });

  it('a store outside the release flag: NOT_AVAILABLE', async () => {
    asOwner();
    shiftStoreId = OUTSIDE_STORE_ID;
    const result = await getCashShiftForCloseAction('shift-1');
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
  });
});
