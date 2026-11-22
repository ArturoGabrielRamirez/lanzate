/**
 * Stage 13 services and schemas — detail permission, history query, the
 * correction's activity log and the schemas' shape
 * (cash registers stage 13; spec §4.6, §6.3, §7)
 *
 * Without a database: the data functions and `fireLog` are mocked.
 * - `getCashShiftDetailService`: only a supervisor (the owner included) reads
 *   the detail, open or closed; anyone else gets `null` without reading
 *   anything — also the cashier of their own open shift (Horacio's decision
 *   of 2026-11-14, option (c)).
 * - `listCashShiftsService`: the filter's days become the Argentine day's
 *   bounds, the page becomes skip/take, and an empty filter means "all". The
 *   search goes to the query as text and as the ids of the cashiers whose
 *   name contains it (without a search the cashiers aren't read).
 * - `notifyCashEvent` `COUNT_CORRECTED`: logs `CASH_SHIFT_COUNT_CORRECTED`
 *   with the correction id and both counts.
 * - `correctCashShiftCountSchema` / `listCashShiftsSchema`: shape only.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import type { CashShiftDetail, ListCashShiftsDataQuery } from '@/features/cash-registers/types/cash-registers.types';

const DETAIL = { shiftId: 'shift-1', status: 'OPEN' } as CashShiftDetail;

const getCashShiftDetailData = mock(async () => DETAIL);
mock.module('@/features/cash-registers/data/get-cash-shift-detail.data', () => ({ getCashShiftDetailData }));

const listCashShiftsData = mock(async (query: ListCashShiftsDataQuery) => {
  void query;
  return { rows: [], total: 0 };
});
mock.module('@/features/cash-registers/data/list-cash-shifts.data', () => ({ listCashShiftsData }));

const listCashShiftCashiersData = mock(async (storeId: string) => {
  void storeId;
  return [
    { userId: 'user-ana', name: 'Ana Pérez' },
    { userId: 'user-bruno', name: 'Bruno Díaz' },
    { userId: 'user-gone', name: null },
  ];
});
mock.module('@/features/cash-registers/data/list-cash-shift-cashiers.data', () => ({ listCashShiftCashiersData }));

const fireLog = mock((params: Record<string, unknown>) => {
  void params;
});
mock.module('@/features/global/utils/fire-log', () => ({ fireLog }));

const { getCashShiftDetailService } = await import('@/features/cash-registers/services/get-cash-shift-detail.service');
const { listCashShiftsService } = await import('@/features/cash-registers/services/list-cash-shifts.service');
const { notifyCashEvent } = await import('@/features/cash-registers/services/notify-cash-event.service');
const { correctCashShiftCountSchema, correctCashShiftCountFormSchema } = await import(
  '@/features/cash-registers/schemas/correct-cash-shift-count.schema'
);
const { listCashShiftsSchema } = await import('@/features/cash-registers/schemas/list-cash-shifts.schema');
const { CASH_AMOUNT_MAX, CASH_SHIFT_HISTORY_MAX_PAGE_SIZE } = await import('@/features/cash-registers/constants/cash-registers.constants');
const { ACTIVITY_ACTIONS, ENTITY_TYPES } = await import('@/features/global/constants/activity-log.constants');

beforeEach(() => {
  getCashShiftDetailData.mockClear();
  listCashShiftsData.mockClear();
  listCashShiftCashiersData.mockClear();
  fireLog.mockClear();
});

async function isValid(schema: { validate: (value: unknown, options?: object) => Promise<unknown> }, value: unknown): Promise<boolean> {
  try {
    await schema.validate(value, { abortEarly: false, stripUnknown: true });
    return true;
  } catch {
    return false;
  }
}

describe('getCashShiftDetailService: who reads the detail', () => {
  it('a supervisor (or the owner) reads any shift of the store', async () => {
    const detail = await getCashShiftDetailService({ shiftId: 'shift-1', storeId: 'store-1', viewerIsSupervisor: true });
    expect(detail).toBe(DETAIL);
    expect(getCashShiftDetailData).toHaveBeenCalledWith('shift-1', 'store-1');
  });

  it('anyone else gets null without any read — also the cashier of their own open shift', async () => {
    // DETAIL is an OPEN shift: the service no longer has a "their own open shift" branch
    const detail = await getCashShiftDetailService({ shiftId: 'shift-1', storeId: 'store-1', viewerIsSupervisor: false });
    expect(detail).toBeNull();
    expect(getCashShiftDetailData).not.toHaveBeenCalled();
  });

  it('a shift that is not of this store (the data answers null) is null for a supervisor too', async () => {
    getCashShiftDetailData.mockImplementationOnce(async () => null as unknown as CashShiftDetail);
    expect(await getCashShiftDetailService({ shiftId: 'other', storeId: 'store-1', viewerIsSupervisor: true })).toBeNull();
  });
});

describe('listCashShiftsService: the query', () => {
  it('days become the Argentine day\'s bounds (UTC−3) and the page becomes skip/take', async () => {
    await listCashShiftsService({ storeId: 'store-1', from: '2026-11-10', to: '2026-11-12', page: 3, pageSize: 20 });
    const query = listCashShiftsData.mock.calls[0][0];
    expect(query.closedFrom?.toISOString()).toBe('2026-11-10T03:00:00.000Z');
    expect(query.closedTo?.toISOString()).toBe('2026-11-13T02:59:59.999Z');
    expect(query.skip).toBe(40);
    expect(query.take).toBe(20);
  });

  it('a search is passed trimmed, with the cashiers whose name contains it (ignoring case)', async () => {
    await listCashShiftsService({ storeId: 'store-1', search: '  ANA ', page: 1, pageSize: 20 });
    const query = listCashShiftsData.mock.calls[0][0];
    expect(query.search).toBe('ANA');
    expect(query.searchCashierUserIds).toEqual(['user-ana']);
    expect(listCashShiftCashiersData).toHaveBeenCalledWith('store-1');
  });

  it('without a search the cashiers are not read', async () => {
    await listCashShiftsService({ storeId: 'store-1', search: '   ', page: 1, pageSize: 20 });
    expect(listCashShiftsData.mock.calls[0][0].search).toBeNull();
    expect(listCashShiftCashiersData).not.toHaveBeenCalled();
  });

  it('empty or missing filters mean "all" (null, never undefined: an undefined key would drop the where)', async () => {
    await listCashShiftsService({ storeId: 'store-1', branchId: '', registerId: null, page: 1, pageSize: 20 });
    expect(listCashShiftsData.mock.calls[0][0]).toEqual({
      storeId: 'store-1',
      search: null,
      searchCashierUserIds: [],
      branchId: null,
      registerId: null,
      cashierUserId: null,
      closedFrom: null,
      closedTo: null,
      skip: 0,
      take: 20,
    });
  });

  it('passes branch, register and cashier through', async () => {
    await listCashShiftsService({ storeId: 'store-1', branchId: 'b', registerId: 'r', cashierUserId: 'u', page: 1, pageSize: 10 });
    expect(listCashShiftsData.mock.calls[0][0]).toMatchObject({ branchId: 'b', registerId: 'r', cashierUserId: 'u' });
  });

  it('a page below 1 is clamped to the first page', async () => {
    await listCashShiftsService({ storeId: 'store-1', page: 0, pageSize: 20 });
    expect(listCashShiftsData.mock.calls[0][0].skip).toBe(0);
  });
});

describe('notifyCashEvent COUNT_CORRECTED', () => {
  it('logs CASH_SHIFT_COUNT_CORRECTED on the shift with the correction id and both counts', () => {
    notifyCashEvent({
      kind: 'COUNT_CORRECTED',
      storeId: 'store-1',
      actorUserId: 'supervisor-1',
      shiftId: 'shift-1',
      correctionId: 'correction-1',
      previousCountedCash: null,
      correctedCountedCash: 1500,
    });
    expect(fireLog).toHaveBeenCalledTimes(1);
    expect(fireLog.mock.calls[0][0]).toEqual({
      userId: 'supervisor-1',
      storeId: 'store-1',
      action: ACTIVITY_ACTIONS.CASH_SHIFT_COUNT_CORRECTED,
      entityType: ENTITY_TYPES.CASH_SHIFT,
      entityId: 'shift-1',
      metadata: { correctionId: 'correction-1', previousCountedCash: null, correctedCountedCash: 1500 },
    });
  });
});

describe('correctCashShiftCountSchema', () => {
  const VALID = { shiftId: 'shift-1', correctedCountedCash: 1500, reason: 'se contó mal' };

  it('accepts a valid correction, also a count of 0 and the cap', async () => {
    expect(await isValid(correctCashShiftCountSchema, VALID)).toBe(true);
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, correctedCountedCash: 0 })).toBe(true);
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, correctedCountedCash: CASH_AMOUNT_MAX })).toBe(true);
  });

  it('rejects a negative count, one above the cap and more than two decimals', async () => {
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, correctedCountedCash: -0.01 })).toBe(false);
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, correctedCountedCash: CASH_AMOUNT_MAX + 1 })).toBe(false);
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, correctedCountedCash: 10.001 })).toBe(false);
  });

  it('the reason is required (1-500 after trimming)', async () => {
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, reason: '   ' })).toBe(false);
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, reason: 'x'.repeat(500) })).toBe(true);
    expect(await isValid(correctCashShiftCountSchema, { ...VALID, reason: 'x'.repeat(501) })).toBe(false);
  });

  it('the dialog\'s form schema does not ask for the shift id', async () => {
    expect(await isValid(correctCashShiftCountFormSchema, { correctedCountedCash: 10, reason: 'ok' })).toBe(true);
    expect(await isValid(correctCashShiftCountFormSchema, { correctedCountedCash: null, reason: 'ok' })).toBe(false);
  });
});

describe('listCashShiftsSchema', () => {
  it('empty filters become null, and page and size get their defaults', async () => {
    const value = await listCashShiftsSchema.validate({ storeId: 's', branchId: '', registerId: '', cashierUserId: '', from: '', to: '' });
    expect(value).toMatchObject({ branchId: null, registerId: null, cashierUserId: null, from: null, to: null, page: 1, pageSize: 20 });
  });

  it('a malformed day, a page below 1 or a size above the cap is rejected', async () => {
    expect(await isValid(listCashShiftsSchema, { storeId: 's', from: '10/11/2026' })).toBe(false);
    expect(await isValid(listCashShiftsSchema, { storeId: 's', page: 0 })).toBe(false);
    expect(await isValid(listCashShiftsSchema, { storeId: 's', pageSize: CASH_SHIFT_HISTORY_MAX_PAGE_SIZE + 1 })).toBe(false);
    expect(await isValid(listCashShiftsSchema, { storeId: 's', pageSize: CASH_SHIFT_HISTORY_MAX_PAGE_SIZE })).toBe(true);
  });

  it('the store is required', async () => {
    expect(await isValid(listCashShiftsSchema, {})).toBe(false);
  });
});
