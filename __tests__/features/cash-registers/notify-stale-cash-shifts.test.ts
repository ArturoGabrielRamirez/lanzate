/**
 * notifyStaleCashShiftsService
 * (cash registers stage 15, spec §4.13, S11)
 *
 * Without a database (data and notifications mocked; the real database
 * behaviour — two runs, one alert — is `stale-shift-alert.dbtest.ts`):
 * - the threshold is `now - staleAfterMs`, both parameters, so a test needs no
 *   `opened_at` edit;
 * - a shift whose alert was already claimed (`stale_alerted_at` set) is not
 *   listed, and one whose claim is lost to another run (count 0) sends nothing;
 * - a store outside the release flag is dropped before claiming anything;
 * - a shift that fails does not cut the loop;
 * - the alert goes to the supervisors (`permission`), with no actor;
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import type { CashAlertContext, StaleCashShiftCandidate } from '@/features/cash-registers/types/cash-registers.types';

const IN_FLAG = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const OUT_OF_FLAG = 'store-outside-the-flag';
const HOUR = 60 * 60 * 1000;
const NOW = new Date('2026-11-15T12:00:00Z').getTime();

let candidates: StaleCashShiftCandidate[] = [];
const listUnalertedStaleCashShiftsData = mock(async (openedBefore: Date) => {
  void openedBefore;
  return candidates;
});
let claimResult: (shiftId: string) => boolean | Error = () => true;
const claimStaleCashShiftAlertData = mock(async (shiftId: string, openedBefore: Date, now: Date) => {
  void openedBefore;
  void now;
  const result = claimResult(shiftId);
  if (result instanceof Error) throw result;
  return result;
});
mock.module('@/features/cash-registers/data/claim-stale-cash-shifts.data', () => ({
  listUnalertedStaleCashShiftsData,
  claimStaleCashShiftAlertData,
}));

function context(shiftName: string): CashAlertContext {
  return {
    storeName: 'Mi Tienda',
    subdomain: 'mi-tienda',
    settings: { mode: 'OPTIONAL', closeTolerance: 0, blindClose: true, largeExpenseThreshold: null },
    registerId: 'register-1',
    registerName: shiftName,
    branchName: 'Centro',
    cashierUserId: 'user-cashier',
    cashierName: 'Ana',
    previousCashierUserId: null,
    previousCashierIsSupervisor: false,
  };
}
let contextResult: (shiftId: string) => CashAlertContext | null | Error = (shiftId) => context(`Caja ${shiftId}`);
const getCashAlertContextData = mock(async (storeId: string, target: { shiftId?: string }) => {
  void storeId;
  const result = contextResult(target.shiftId ?? '');
  if (result instanceof Error) throw result;
  return result;
});
mock.module('@/features/cash-registers/data/get-cash-alert-context.data', () => ({ getCashAlertContextData }));

const fireNotification = mock((params: Record<string, unknown>) => {
  void params;
});
mock.module('@/features/notifications/utils/fire-notification', () => ({ fireNotification, fireNotificationTo: mock(() => {}) }));

const { notifyStaleCashShiftsService } = await import('@/features/cash-registers/services/notify-stale-cash-shifts.service');
const { STALE_CASH_SHIFT_AFTER_MS } = await import('@/features/cash-registers/constants/cash-registers.constants');

beforeEach(() => {
  candidates = [];
  claimResult = () => true;
  contextResult = (shiftId) => context(`Caja ${shiftId}`);
  listUnalertedStaleCashShiftsData.mockClear();
  claimStaleCashShiftAlertData.mockClear();
  getCashAlertContextData.mockClear();
  fireNotification.mockClear();
});

describe('notifyStaleCashShiftsService', () => {
  it('lists the shifts opened before now minus the threshold', async () => {
    await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });
    expect(listUnalertedStaleCashShiftsData.mock.calls[0][0].toISOString()).toBe(new Date(NOW - 24 * HOUR).toISOString());
  });

  it('a short threshold or a later "now" move the cut: nothing is hard-coded to 24 h', async () => {
    await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 1000 });
    await notifyStaleCashShiftsService({ now: NOW + 48 * HOUR, staleAfterMs: 24 * HOUR });
    expect(listUnalertedStaleCashShiftsData.mock.calls[0][0].getTime()).toBe(NOW - 1000);
    expect(listUnalertedStaleCashShiftsData.mock.calls[1][0].getTime()).toBe(NOW + 24 * HOUR);
  });

  it('one STALE_SHIFT alert per claimed shift, to the supervisors, with register, branch and cashier', async () => {
    candidates = [{ id: 's1', storeId: IN_FLAG }];
    const result = await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });

    expect(result).toEqual({ checked: 1, alerted: 1 });
    expect(fireNotification).toHaveBeenCalledTimes(1);
    const params = fireNotification.mock.calls[0][0];
    expect(params.storeId).toBe(IN_FLAG);
    expect(params.type).toBe('CASH_REGISTER_ALERT');
    expect(params.permission).toBe('can_supervise_cash_registers');
    expect(params.excludeUserId).toBeUndefined();
    expect(params.payload).toEqual({
      kind: 'STALE_SHIFT',
      shiftId: 's1',
      registerName: 'Caja s1',
      branchName: 'Centro',
      cashierName: 'Ana',
    });
  });

  it('claims with the same cut and the run\'s "now"', async () => {
    candidates = [{ id: 's1', storeId: IN_FLAG }];
    await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });
    const [shiftId, openedBefore, now] = claimStaleCashShiftAlertData.mock.calls[0];
    expect(shiftId).toBe('s1');
    expect(openedBefore.getTime()).toBe(NOW - 24 * HOUR);
    expect(now.getTime()).toBe(NOW);
  });

  it('a shift whose claim is lost (another run won it, or it closed meanwhile) sends nothing', async () => {
    candidates = [{ id: 's1', storeId: IN_FLAG }];
    claimResult = () => false;
    const result = await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });

    expect(result).toEqual({ checked: 1, alerted: 0 });
    expect(fireNotification).not.toHaveBeenCalled();
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });

  it('no candidates (every stale shift already alerted, or none stale): nothing claimed, nothing sent', async () => {
    const result = await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });
    expect(result).toEqual({ checked: 0, alerted: 0 });
    expect(claimStaleCashShiftAlertData).not.toHaveBeenCalled();
    expect(fireNotification).not.toHaveBeenCalled();
  });

  it('a store outside the release flag is dropped before anything is claimed', async () => {
    candidates = [
      { id: 'out', storeId: OUT_OF_FLAG },
      { id: 'in', storeId: IN_FLAG },
    ];
    const result = await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });

    expect(result).toEqual({ checked: 1, alerted: 1 });
    expect(claimStaleCashShiftAlertData.mock.calls.map((call) => call[0])).toEqual(['in']);
    expect(fireNotification).toHaveBeenCalledTimes(1);
  });

  it('a shift that fails does not cut the loop: the next ones are still alerted, and the error is logged', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    candidates = [
      { id: 'a', storeId: IN_FLAG },
      { id: 'boom-claim', storeId: IN_FLAG },
      { id: 'boom-context', storeId: IN_FLAG },
      { id: 'd', storeId: IN_FLAG },
    ];
    claimResult = (shiftId) => (shiftId === 'boom-claim' ? new Error('claim failed') : true);
    contextResult = (shiftId) => (shiftId === 'boom-context' ? new Error('context failed') : context(`Caja ${shiftId}`));

    const result = await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });

    expect(result).toEqual({ checked: 4, alerted: 2 });
    expect(fireNotification.mock.calls.map((call) => (call[0].payload as { shiftId: string }).shiftId)).toEqual(['a', 'd']);
    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it('a claimed shift whose context is gone (null) sends nothing and is not counted', async () => {
    candidates = [{ id: 's1', storeId: IN_FLAG }];
    contextResult = () => null;
    const result = await notifyStaleCashShiftsService({ now: NOW, staleAfterMs: 24 * HOUR });
    expect(result).toEqual({ checked: 1, alerted: 0 });
    expect(fireNotification).not.toHaveBeenCalled();
  });

  it('the production threshold is 24 hours', () => {
    expect(STALE_CASH_SHIFT_AFTER_MS).toBe(24 * HOUR);
  });
});
