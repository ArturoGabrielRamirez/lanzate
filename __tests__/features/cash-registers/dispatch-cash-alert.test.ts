/**
 * dispatchCashAlertService and notifyCashEvent's hook
 * (cash registers stage 15, spec §4.13)
 *
 * Without a database: the context and count data, the close email service and
 * `fireNotification` / `fireNotificationTo` are mocked, so what is checked is
 * who is alerted, about what, and when not:
 * - every alert goes to `permission: 'can_supervise_cash_registers'` (the
 *   owner is added by `fireNotification` itself) and never to the actor;
 * - `CLOSE_DIFFERENCE` only past the store's tolerance (|difference| > it);
 * - `OPENING_DIFFERENCE`: nothing at 0; the previous cashier gets their own
 *   alert unless they are the actor or already a supervisor (the dedup);
 * - `LARGE_EXPENSE`: expenses and register withdrawals at or above the
 *   threshold; no threshold (null) means no alert; income never alerts;
 * - `MOVEMENTS_AFTER_REVEAL`: once per close, only with standing movements;
 * - `MOVEMENT_VOIDED` and `REGISTER_CONTRIBUTION` do not alert;
 * - the close sends the receipt mail and a failing mail does not throw;
 * - `notifyCashEvent` does not throw (or leave a rejection) when the dispatch fails;
 * - stage 16 (supplier payments): `SUPPLIER_PAYMENT_PAID` alerts only when the paid
 *   amount differs from the assigned one, with the difference and the supplier,
 *   never to the actor and never as `LARGE_EXPENSE`; assigned, corrected and
 *   cancelled do not alert; `notifyCashEvent` logs the four new activity actions.
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';

import type { CashAlertContext, CashEvent } from '@/features/cash-registers/types/cash-registers.types';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';

const STORE = 'store-1';
const ACTOR = 'user-actor';
const SHIFT = 'shift-1';

function context(overrides: Partial<CashAlertContext> = {}): CashAlertContext {
  return {
    storeName: 'Mi Tienda',
    subdomain: 'mi-tienda',
    settings: { mode: 'OPTIONAL', closeTolerance: 10, blindClose: true, largeExpenseThreshold: 5000 },
    registerId: 'register-1',
    registerName: 'Caja 1',
    branchName: 'Centro',
    cashierUserId: 'user-cashier',
    cashierName: 'Ana',
    previousCashierUserId: null,
    previousCashierIsSupervisor: false,
    ...overrides,
  };
}

let currentContext: CashAlertContext | null = context();
const getCashAlertContextData = mock(async (storeId: string, target: Record<string, string>) => {
  void storeId;
  void target;
  return currentContext;
});
mock.module('@/features/cash-registers/data/get-cash-alert-context.data', () => ({ getCashAlertContextData }));

let afterRevealCount = 0;
const countMovementsAfterRevealData = mock(async (storeId: string, shiftId: string) => {
  void storeId;
  void shiftId;
  return afterRevealCount;
});
mock.module('@/features/cash-registers/data/count-movements-after-reveal.data', () => ({ countMovementsAfterRevealData }));

let emailImpl: () => Promise<void> = async () => {};
const sendCashShiftClosedEmailService = mock(() => emailImpl());
mock.module('@/features/cash-registers/services/send-cash-shift-closed-email.service', () => ({ sendCashShiftClosedEmailService }));

const fireNotification = mock((params: Record<string, unknown>) => {
  void params;
});
const fireNotificationTo = mock((userId: string, type: string, payload: Record<string, unknown>, storeId?: string) => {
  void userId;
  void type;
  void payload;
  void storeId;
});
mock.module('@/features/notifications/utils/fire-notification', () => ({ fireNotification, fireNotificationTo }));

const fireLog = mock((params: Record<string, unknown>) => {
  void params;
});
mock.module('@/features/global/utils/fire-log', () => ({ fireLog }));

const { dispatchCashAlertService } = await import('@/features/cash-registers/services/dispatch-cash-alert.service');
const { notifyCashEvent } = await import('@/features/cash-registers/services/notify-cash-event.service');

beforeEach(() => {
  currentContext = context();
  afterRevealCount = 0;
  emailImpl = async () => {};
  getCashAlertContextData.mockClear();
  countMovementsAfterRevealData.mockClear();
  sendCashShiftClosedEmailService.mockClear();
  fireNotification.mockClear();
  fireNotificationTo.mockClear();
  fireLog.mockClear();
});

/** The `kind` of every alert the supervisors' fan-out got. */
function alertKinds(): string[] {
  return fireNotification.mock.calls.map((call) => (call[0].payload as { kind: string }).kind);
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('every alert: recipients', () => {
  it('goes to the owner and the supervisors (permission), as a CASH_REGISTER_ALERT of the store, without the actor', async () => {
    await dispatchCashAlertService({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: -50 });

    expect(fireNotification).toHaveBeenCalledTimes(1);
    const params = fireNotification.mock.calls[0][0];
    expect(params.storeId).toBe(STORE);
    expect(params.type).toBe('CASH_REGISTER_ALERT');
    expect(params.permission).toBe('can_supervise_cash_registers');
    expect(params.excludeUserId).toBe(ACTOR);
  });

  it('with no actor (null) nobody is excluded', async () => {
    await dispatchCashAlertService({
      kind: 'LATE_ADJUSTMENT',
      storeId: STORE,
      actorUserId: null,
      shiftId: SHIFT,
      adjustmentKind: 'MP_REVERSAL',
    } as unknown as CashEvent);

    expect(fireNotification).toHaveBeenCalledTimes(1);
    expect(fireNotification.mock.calls[0][0].excludeUserId).toBeUndefined();
  });

  it('the payload carries register, branch and cashier of the context', async () => {
    await dispatchCashAlertService({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 100 });

    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({
      kind: 'CLOSE_DIFFERENCE',
      shiftId: SHIFT,
      registerName: 'Caja 1',
      branchName: 'Centro',
      cashierName: 'Ana',
      difference: 100,
    });
  });

  it('nothing goes out when the shift is not of the store (context null)', async () => {
    currentContext = null;
    await dispatchCashAlertService({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 999 });
    await dispatchCashAlertService({ kind: 'SHIFT_OPENED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, openingDifference: 50 });

    expect(fireNotification).not.toHaveBeenCalled();
    expect(fireNotificationTo).not.toHaveBeenCalled();
    expect(sendCashShiftClosedEmailService).not.toHaveBeenCalled();
  });
});

describe('CLOSE_DIFFERENCE: only past the tolerance', () => {
  const close = (difference: number): CashEvent => ({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference });

  it('a difference over the tolerance alerts (negative or positive)', async () => {
    await dispatchCashAlertService(close(-10.01));
    await dispatchCashAlertService(close(10.01));
    expect(alertKinds()).toEqual(['CLOSE_DIFFERENCE', 'CLOSE_DIFFERENCE']);
  });

  it('a difference equal to the tolerance does not alert', async () => {
    await dispatchCashAlertService(close(10));
    await dispatchCashAlertService(close(-10));
    expect(alertKinds()).toEqual([]);
  });

  it('a difference under the tolerance, or none, does not alert', async () => {
    await dispatchCashAlertService(close(3));
    await dispatchCashAlertService(close(0));
    expect(alertKinds()).toEqual([]);
  });

  it('with tolerance 0 any difference alerts, a float rounding artifact does not', async () => {
    currentContext = context({ settings: { mode: 'OPTIONAL', closeTolerance: 0, blindClose: true, largeExpenseThreshold: null } });
    await dispatchCashAlertService(close(0.01));
    expect(alertKinds()).toEqual(['CLOSE_DIFFERENCE']);

    fireNotification.mockClear();
    await dispatchCashAlertService(close(0.1 + 0.2 - 0.3)); // 5.5e-17
    expect(alertKinds()).toEqual([]);
  });
});

describe('SHIFT_CLOSED: movements after the reveal and the receipt mail', () => {
  const close: CashEvent = { kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 0 };

  it('standing movements recorded after the reveal alert once', async () => {
    afterRevealCount = 3;
    await dispatchCashAlertService(close);

    expect(alertKinds()).toEqual(['MOVEMENTS_AFTER_REVEAL']);
    expect(countMovementsAfterRevealData).toHaveBeenCalledTimes(1);
    expect(countMovementsAfterRevealData).toHaveBeenCalledWith(STORE, SHIFT);
    const params = fireNotification.mock.calls[0][0];
    expect(params.permission).toBe('can_supervise_cash_registers');
    expect(params.excludeUserId).toBe(ACTOR);
    expect(params.payload).toMatchObject({ registerName: 'Caja 1', branchName: 'Centro', cashierName: 'Ana' });
  });

  it('no movements after the reveal (or all voided: the count is 0) does not alert', async () => {
    afterRevealCount = 0;
    await dispatchCashAlertService(close);
    expect(alertKinds()).toEqual([]);
  });

  it('a close with both a difference and movements after the reveal sends one alert of each', async () => {
    afterRevealCount = 1;
    await dispatchCashAlertService({ ...close, difference: 500 } as CashEvent);
    expect(alertKinds()).toEqual(['CLOSE_DIFFERENCE', 'MOVEMENTS_AFTER_REVEAL']);
  });

  it('sends the receipt mail with the store, the shift and the context already read', async () => {
    await dispatchCashAlertService(close);
    expect(sendCashShiftClosedEmailService).toHaveBeenCalledTimes(1);
    expect(sendCashShiftClosedEmailService).toHaveBeenCalledWith(STORE, SHIFT, currentContext);
  });

  it('sends the mail even when there is no alert to send', async () => {
    await dispatchCashAlertService(close);
    expect(alertKinds()).toEqual([]);
    expect(sendCashShiftClosedEmailService).toHaveBeenCalledTimes(1);
  });

  it('a mail that fails is logged and does not reject the dispatch', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    emailImpl = async () => {
      throw new Error('resend down');
    };

    await dispatchCashAlertService({ ...close, difference: 500 } as CashEvent);
    await flush();

    expect(alertKinds()).toEqual(['CLOSE_DIFFERENCE']);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe('OPENING_DIFFERENCE: supervisors and the previous cashier, once each', () => {
  const open = (openingDifference: number): CashEvent => ({ kind: 'SHIFT_OPENED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, openingDifference });

  it('no difference: no alert and no read', async () => {
    await dispatchCashAlertService(open(0));
    expect(fireNotification).not.toHaveBeenCalled();
    expect(fireNotificationTo).not.toHaveBeenCalled();
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });

  it('a difference alerts the supervisors with the difference, without the actor', async () => {
    await dispatchCashAlertService(open(-200));

    expect(fireNotification).toHaveBeenCalledTimes(1);
    const params = fireNotification.mock.calls[0][0];
    expect(params.permission).toBe('can_supervise_cash_registers');
    expect(params.excludeUserId).toBe(ACTOR);
    expect(params.payload).toMatchObject({ kind: 'OPENING_DIFFERENCE', difference: -200, registerName: 'Caja 1' });
  });

  it('the previous cashier also gets their own alert', async () => {
    currentContext = context({ previousCashierUserId: 'user-previous' });
    await dispatchCashAlertService(open(-200));

    expect(fireNotificationTo).toHaveBeenCalledTimes(1);
    const [userId, type, payload, storeId] = fireNotificationTo.mock.calls[0];
    expect(userId).toBe('user-previous');
    expect(type).toBe('CASH_REGISTER_ALERT');
    expect(storeId).toBe(STORE);
    expect(payload).toMatchObject({ kind: 'OPENING_DIFFERENCE', difference: -200, storeId: STORE, storeName: 'Mi Tienda' });
  });

  it('the previous cashier is the one opening: no second alert for them', async () => {
    currentContext = context({ previousCashierUserId: ACTOR });
    await dispatchCashAlertService(open(-200));
    expect(fireNotification).toHaveBeenCalledTimes(1);
    expect(fireNotificationTo).not.toHaveBeenCalled();
  });

  it('the previous cashier is the owner or a supervisor: they already get the supervisors\' alert, not a second one', async () => {
    currentContext = context({ previousCashierUserId: 'user-previous', previousCashierIsSupervisor: true });
    await dispatchCashAlertService(open(-200));
    expect(fireNotification).toHaveBeenCalledTimes(1);
    expect(fireNotificationTo).not.toHaveBeenCalled();
  });

  it('no previous cashier (first opening, or no longer an active employee): only the supervisors', async () => {
    currentContext = context({ previousCashierUserId: null });
    await dispatchCashAlertService(open(50));
    expect(fireNotification).toHaveBeenCalledTimes(1);
    expect(fireNotificationTo).not.toHaveBeenCalled();
  });
});

describe('LARGE_EXPENSE: at or above the threshold, expenses and withdrawals only', () => {
  const expense = (amount: number, type: 'EXPENSE' | 'INCOME' = 'EXPENSE'): CashEvent => ({
    kind: 'MOVEMENT_CREATED',
    storeId: STORE,
    actorUserId: ACTOR,
    shiftId: SHIFT,
    movementId: 'movement-1',
    type,
    category: type === 'EXPENSE' ? 'STORE_EXPENSE' : 'OTHER_INCOME',
    amount,
  });
  const withdrawal = (amount: number): CashEvent => ({
    kind: 'REGISTER_WITHDRAWAL',
    storeId: STORE,
    actorUserId: ACTOR,
    registerId: 'register-1',
    movementId: 'movement-2',
    amount,
  });

  it('an expense at the threshold alerts (>=)', async () => {
    await dispatchCashAlertService(expense(5000));
    expect(alertKinds()).toEqual(['LARGE_EXPENSE']);
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({ amount: 5000, category: 'STORE_EXPENSE', shiftId: SHIFT });
    expect(fireNotification.mock.calls[0][0].excludeUserId).toBe(ACTOR);
  });

  it('an expense above the threshold alerts', async () => {
    await dispatchCashAlertService(expense(5000.01));
    expect(alertKinds()).toEqual(['LARGE_EXPENSE']);
  });

  it('an expense just under the threshold does not alert', async () => {
    await dispatchCashAlertService(expense(4999.99));
    expect(alertKinds()).toEqual([]);
  });

  it('a threshold of null (off) never alerts, however large the expense', async () => {
    currentContext = context({ settings: { mode: 'OPTIONAL', closeTolerance: 0, blindClose: true, largeExpenseThreshold: null } });
    await dispatchCashAlertService(expense(99_999_999));
    await dispatchCashAlertService(withdrawal(99_999_999));
    expect(alertKinds()).toEqual([]);
  });

  it('an income never alerts and does not even read the context', async () => {
    await dispatchCashAlertService(expense(1_000_000, 'INCOME'));
    expect(alertKinds()).toEqual([]);
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });

  it('a withdrawal from the register at or above the threshold alerts, with no shift and as OWNER_WITHDRAWAL', async () => {
    await dispatchCashAlertService(withdrawal(5000));
    expect(alertKinds()).toEqual(['LARGE_EXPENSE']);
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({ shiftId: null, amount: 5000, category: 'OWNER_WITHDRAWAL' });
    expect(getCashAlertContextData).toHaveBeenCalledWith(STORE, { registerId: 'register-1' });
  });

  it('a withdrawal under the threshold does not alert', async () => {
    await dispatchCashAlertService(withdrawal(100));
    expect(alertKinds()).toEqual([]);
  });
});

describe('the other kinds', () => {
  it('LATE_ADJUSTMENT alerts with the adjustment kind', async () => {
    await dispatchCashAlertService({
      kind: 'LATE_ADJUSTMENT',
      storeId: STORE,
      actorUserId: ACTOR,
      shiftId: SHIFT,
      adjustmentKind: 'PAYMENT_METHOD_CHANGED',
    } as unknown as CashEvent);
    expect(alertKinds()).toEqual(['LATE_ADJUSTMENT']);
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({ adjustmentKind: 'PAYMENT_METHOD_CHANGED' });
  });

  it('SHIFT_AUTO_CLOSED alerts with the close kind', async () => {
    await dispatchCashAlertService({
      kind: 'SHIFT_AUTO_CLOSED',
      storeId: STORE,
      actorUserId: ACTOR,
      shiftId: SHIFT,
      closeKind: 'AUTO_STORE_CLOSED',
      cashierUserId: 'user-cashier',
      closingExpectedCash: 100,
    });
    expect(alertKinds()).toEqual(['SHIFT_AUTO_CLOSED']);
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({ closeKind: 'AUTO_STORE_CLOSED' });
    expect(sendCashShiftClosedEmailService).not.toHaveBeenCalled();
  });

  it('COUNT_CORRECTED alerts with both counts', async () => {
    await dispatchCashAlertService({
      kind: 'COUNT_CORRECTED',
      storeId: STORE,
      actorUserId: ACTOR,
      shiftId: SHIFT,
      correctionId: 'correction-1',
      previousCountedCash: 900,
      correctedCountedCash: 950,
    } as unknown as CashEvent);
    expect(alertKinds()).toEqual(['COUNT_CORRECTED']);
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({ previousCountedCash: 900, correctedCountedCash: 950 });
  });

  it('MOVEMENT_VOIDED and REGISTER_CONTRIBUTION do not alert and read nothing', async () => {
    await dispatchCashAlertService({
      kind: 'MOVEMENT_VOIDED',
      storeId: STORE,
      actorUserId: ACTOR,
      shiftId: SHIFT,
      movementId: 'movement-1',
    });
    await dispatchCashAlertService({
      kind: 'REGISTER_CONTRIBUTION',
      storeId: STORE,
      actorUserId: ACTOR,
      registerId: 'register-1',
      movementId: 'movement-2',
      amount: 1_000_000,
    } as unknown as CashEvent);

    expect(fireNotification).not.toHaveBeenCalled();
    expect(fireNotificationTo).not.toHaveBeenCalled();
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });
});

describe('notifyCashEvent: the dispatch never breaks the caller', () => {
  it('a dispatch that fails (context read throws) does not throw and does not leave a rejection; it is logged', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    getCashAlertContextData.mockImplementationOnce(async () => {
      throw new Error('db down');
    });

    expect(() =>
      notifyCashEvent({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 500 }),
    ).not.toThrow();
    await flush();

    expect(errorSpy).toHaveBeenCalled();
    expect(String(errorSpy.mock.calls[0][0])).toContain('[notifyCashEvent] Alert error');
    errorSpy.mockRestore();
  });

  it('still logs the activity when the dispatch fails', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    getCashAlertContextData.mockImplementationOnce(async () => {
      throw new Error('db down');
    });

    notifyCashEvent({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 500 });
    await flush();

    expect(fireLog).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it('a good event reaches the dispatch: the alert goes out', async () => {
    notifyCashEvent({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 500 });
    await flush();
    expect(alertKinds()).toEqual(['CLOSE_DIFFERENCE']);
  });

  it('the call returns before the dispatch finishes (it is not awaited)', () => {
    let finished = false;
    getCashAlertContextData.mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      finished = true;
      return currentContext;
    });

    notifyCashEvent({ kind: 'SHIFT_CLOSED', storeId: STORE, actorUserId: ACTOR, shiftId: SHIFT, difference: 0 });
    expect(finished).toBe(false);
  });
});

describe('SUPPLIER_PAYMENT_PAID (stage 16, spec §4.8, P4): alerts only when the amount differs', () => {
  const paid = (paidAmount: number, assignedAmount = 90000): CashEvent => ({
    kind: 'SUPPLIER_PAYMENT_PAID',
    storeId: STORE,
    actorUserId: ACTOR,
    shiftId: SHIFT,
    registerId: 'register-1',
    supplierPaymentId: 'payment-1',
    movementId: 'movement-1',
    supplierName: 'Arcor',
    assignedAmount,
    paidAmount,
  });

  it('the same amount does not alert and does not even read the context', async () => {
    await dispatchCashAlertService(paid(90000));
    expect(alertKinds()).toEqual([]);
    expect(fireNotificationTo).not.toHaveBeenCalled();
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });

  it('an amount equal up to float noise does not alert', async () => {
    await dispatchCashAlertService(paid(0.1 + 0.2, 0.3));
    expect(alertKinds()).toEqual([]);
  });

  it('more than assigned alerts with the positive difference, the amount paid and the supplier', async () => {
    await dispatchCashAlertService(paid(92000));

    expect(alertKinds()).toEqual(['SUPPLIER_PAYMENT_DIFFERENCE']);
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({
      kind: 'SUPPLIER_PAYMENT_DIFFERENCE',
      shiftId: SHIFT,
      difference: 2000,
      amount: 92000,
      supplierName: 'Arcor',
      registerName: 'Caja 1',
      branchName: 'Centro',
      cashierName: 'Ana',
    });
    expect(getCashAlertContextData).toHaveBeenCalledWith(STORE, { shiftId: SHIFT });
  });

  it('less than assigned alerts with the negative difference', async () => {
    await dispatchCashAlertService(paid(88500.5));
    expect(fireNotification.mock.calls[0][0].payload).toMatchObject({ difference: -1499.5, amount: 88500.5 });
  });

  it('a one-cent difference alerts (rounded to two decimals, not swallowed)', async () => {
    await dispatchCashAlertService(paid(90000.01));
    expect(alertKinds()).toEqual(['SUPPLIER_PAYMENT_DIFFERENCE']);
    expect((fireNotification.mock.calls[0][0].payload as { difference: number }).difference).toBe(0.01);
  });

  it('goes to the owner and the supervisors by permission, never to the actor', async () => {
    await dispatchCashAlertService(paid(92000));

    const params = fireNotification.mock.calls[0][0];
    expect(params.storeId).toBe(STORE);
    expect(params.type).toBe('CASH_REGISTER_ALERT');
    expect(params.permission).toBe('can_supervise_cash_registers');
    expect(params.excludeUserId).toBe(ACTOR);
    expect(fireNotificationTo).not.toHaveBeenCalled();
  });

  it('never raises LARGE_EXPENSE, however large the amount and whatever the threshold', async () => {
    // The threshold is 5000: paying 92000 would be a large expense if it were a plain movement
    await dispatchCashAlertService(paid(92000));
    await dispatchCashAlertService(paid(90000));
    expect(alertKinds()).toEqual(['SUPPLIER_PAYMENT_DIFFERENCE']);
    expect(alertKinds()).not.toContain('LARGE_EXPENSE');
  });

  it('nothing goes out when the shift is not of the store (context null)', async () => {
    currentContext = null;
    await dispatchCashAlertService(paid(92000));
    expect(fireNotification).not.toHaveBeenCalled();
  });

  it('assigned, corrected and cancelled do not alert and read nothing', async () => {
    await dispatchCashAlertService({
      kind: 'SUPPLIER_PAYMENT_ASSIGNED',
      storeId: STORE,
      actorUserId: ACTOR,
      registerId: 'register-1',
      supplierPaymentId: 'payment-1',
      supplierName: 'Arcor',
      assignedAmount: 1_000_000,
      contributed: true,
    });
    await dispatchCashAlertService({
      kind: 'SUPPLIER_PAYMENT_UPDATED',
      storeId: STORE,
      actorUserId: ACTOR,
      registerId: 'register-1',
      supplierPaymentId: 'payment-1',
      before: { supplierName: 'Arcor', assignedAmount: 1 },
      after: { supplierName: 'Arcor', assignedAmount: 1_000_000 },
    });
    await dispatchCashAlertService({
      kind: 'SUPPLIER_PAYMENT_CANCELLED',
      storeId: STORE,
      actorUserId: ACTOR,
      registerId: 'register-1',
      supplierPaymentId: 'payment-1',
      supplierName: 'Arcor',
      assignedAmount: 1_000_000,
      reason: 'Duplicado',
    });

    expect(fireNotification).not.toHaveBeenCalled();
    expect(fireNotificationTo).not.toHaveBeenCalled();
    expect(getCashAlertContextData).not.toHaveBeenCalled();
  });
});

describe('notifyCashEvent: the four supplier payment events go to the activity log (stage 16)', () => {
  const REGISTER = 'register-1';
  const PAYMENT = 'payment-1';

  const assigned: CashEvent = {
    kind: 'SUPPLIER_PAYMENT_ASSIGNED',
    storeId: STORE,
    actorUserId: ACTOR,
    registerId: REGISTER,
    supplierPaymentId: PAYMENT,
    supplierName: 'Arcor',
    assignedAmount: 90000,
    contributed: true,
  };
  const updated: CashEvent = {
    kind: 'SUPPLIER_PAYMENT_UPDATED',
    storeId: STORE,
    actorUserId: ACTOR,
    registerId: REGISTER,
    supplierPaymentId: PAYMENT,
    before: { supplierName: 'Arcor', assignedAmount: 90000 },
    after: { supplierName: 'Arcor', assignedAmount: 91000 },
  };
  const paid: CashEvent = {
    kind: 'SUPPLIER_PAYMENT_PAID',
    storeId: STORE,
    actorUserId: ACTOR,
    shiftId: SHIFT,
    registerId: REGISTER,
    supplierPaymentId: PAYMENT,
    movementId: 'movement-1',
    supplierName: 'Arcor',
    assignedAmount: 90000,
    paidAmount: 92000,
  };
  const cancelled: CashEvent = {
    kind: 'SUPPLIER_PAYMENT_CANCELLED',
    storeId: STORE,
    actorUserId: ACTOR,
    registerId: REGISTER,
    supplierPaymentId: PAYMENT,
    supplierName: 'Arcor',
    assignedAmount: 90000,
    reason: 'Duplicado',
  };

  it('ASSIGNED: one log entry of the register, with supplier, amount and whether it contributed', () => {
    notifyCashEvent(assigned);

    expect(fireLog).toHaveBeenCalledTimes(1);
    expect(fireLog.mock.calls[0][0]).toEqual({
      userId: ACTOR,
      storeId: STORE,
      action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_ASSIGNED,
      entityType: ENTITY_TYPES.CASH_REGISTER,
      entityId: REGISTER,
      metadata: { supplierPaymentId: PAYMENT, supplierName: 'Arcor', assignedAmount: 90000, contributed: true },
    });
  });

  it('UPDATED: the log keeps the before and the after', () => {
    notifyCashEvent(updated);

    expect(fireLog.mock.calls[0][0]).toMatchObject({
      action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_UPDATED,
      entityType: ENTITY_TYPES.CASH_REGISTER,
      entityId: REGISTER,
      metadata: {
        supplierPaymentId: PAYMENT,
        before: { supplierName: 'Arcor', assignedAmount: 90000 },
        after: { supplierName: 'Arcor', assignedAmount: 91000 },
      },
    });
  });

  it('PAID: the log carries both amounts, the movement and the shift', () => {
    notifyCashEvent(paid);

    expect(fireLog.mock.calls[0][0]).toMatchObject({
      action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_PAID,
      entityId: REGISTER,
      metadata: { supplierPaymentId: PAYMENT, movementId: 'movement-1', shiftId: SHIFT, supplierName: 'Arcor', assignedAmount: 90000, paidAmount: 92000 },
    });
  });

  it('CANCELLED: the log carries the reason', () => {
    notifyCashEvent(cancelled);

    expect(fireLog.mock.calls[0][0]).toMatchObject({
      action: ACTIVITY_ACTIONS.CASH_SUPPLIER_PAYMENT_CANCELLED,
      metadata: { supplierPaymentId: PAYMENT, supplierName: 'Arcor', assignedAmount: 90000, reason: 'Duplicado' },
    });
  });

  it('the four actions are different and are the four new constants', () => {
    for (const event of [assigned, updated, paid, cancelled]) notifyCashEvent(event);

    const actions = fireLog.mock.calls.map((call) => call[0].action);
    expect(actions).toEqual([
      'CASH_SUPPLIER_PAYMENT_ASSIGNED',
      'CASH_SUPPLIER_PAYMENT_UPDATED',
      'CASH_SUPPLIER_PAYMENT_PAID',
      'CASH_SUPPLIER_PAYMENT_CANCELLED',
    ]);
  });

  it('never throws, for any of them, even when the dispatch of the paid one fails', async () => {
    const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
    getCashAlertContextData.mockImplementationOnce(async () => {
      throw new Error('db down');
    });

    for (const event of [assigned, updated, cancelled, paid]) expect(() => notifyCashEvent(event)).not.toThrow();
    await flush();

    expect(fireLog).toHaveBeenCalledTimes(4);
    expect(String(errorSpy.mock.calls[0][0])).toContain('[notifyCashEvent] Alert error');
    errorSpy.mockRestore();
  });

  it('a paid event with a different amount reaches the alert through notifyCashEvent', async () => {
    notifyCashEvent(paid);
    await flush();
    expect(alertKinds()).toEqual(['SUPPLIER_PAYMENT_DIFFERENCE']);
  });
});
