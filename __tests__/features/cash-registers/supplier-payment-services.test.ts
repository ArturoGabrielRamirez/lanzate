/**
 * Supplier payment services — Unit Tests (cash registers stage 16, spec §4.8)
 *
 * Assign, correct, pay and cancel with the data layer mocked and a fake
 * transaction. Every decision branch of the services is covered here; the
 * lock ORDER is in `lock-order/supplier-payments-lock-order.test.ts` and the
 * real database in `supplier-payments.dbtest.ts`.
 *
 * - every service starts by rejecting a store without the flag (NOT_AVAILABLE),
 *   before opening a transaction;
 * - assign: `DISABLED` rejects with and without a contribution; an archived,
 *   foreign, missing or plan-blocked register is rejected; a contribution on a
 *   register in use goes into its `OPEN` shift (re-validated under SHARE), on
 *   a free one it raises `lastClosedCash`; no contribution writes only the
 *   pending payment; the register lock mode is chosen up front;
 * - pay: only the register's `OPEN` shift; the payment must be of that
 *   register and store; who can pay (cashier of the shift, owner, supervisor,
 *   always with `can_record_cash_movements`); not `PENDING` is rejected;
 *   `recordedAfterReveal`; a default or a typed reason; the event;
 * - correct and cancel: only `PENDING`, in the payment's store.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { SUPPLIER_PAYMENT_PAID_REASON } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';

const STORE_ID = CASH_REGISTERS_PREVIEW_STORE_IDS[0];
const NON_PREVIEW_STORE_ID = 'store-outside-the-preview';
const BRANCH_ID = 'branch-1';
const REGISTER_ID = 'register-1';
const SHIFT_ID = 'shift-1';
const PAYMENT_ID = 'payment-1';
const CASHIER_ID = 'cashier-1';

type Call = { name: string; args: unknown[] };

let calls: Call[] = [];
let notified: Array<Record<string, unknown>> = [];
let transactions = 0;

let settingsMode: 'DISABLED' | 'OPTIONAL' | 'REQUIRED' = 'OPTIONAL';
let branchOpen = true;
let registerRow: { id: string; storeId: string; branchId: string; deletedAt: Date | null } | null = null;
let openableStatus: 'FREE' | 'IN_USE' | 'PLAN_BLOCKED' | null = 'FREE';
let openShiftId: string | null = null;
let shiftRow: { id: string; storeId: string; registerId: string; status: string; openedByUserId: string } | null = null;
let revealedAt: Date | null = null;
let paymentRow: {
  id: string;
  storeId: string;
  registerId: string;
  status: 'PENDING' | 'PAID' | 'CANCELLED';
  assignedAmount: number;
  supplierName: string;
} | null = null;

function record(name: string, ...args: unknown[]) {
  calls.push({ name, args });
}
const names = () => calls.map((call) => call.name);
const callOf = (name: string) => calls.find((call) => call.name === name);

const fakeTx = { $executeRaw: async () => 1, $queryRaw: async () => [] };

mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      transactions += 1;
      return fn(fakeTx);
    },
  },
}));
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: (event: Record<string, unknown>) => {
    notified.push(event);
  },
}));
mock.module('@/features/cash-registers/data/cash-locks.data', () => ({
  lockStoreForCashData: async () => record('lockStore'),
  lockCashRegisterData: async (_tx: unknown, id: string, mode: string) => {
    record('lockRegister', id, mode);
    return registerRow;
  },
  lockCashShiftData: async (_tx: unknown, id: string, mode: string) => {
    record('lockShift', id, mode);
    return shiftRow;
  },
  lockSupplierPaymentData: async (_tx: unknown, id: string) => {
    record('lockPayment', id);
    return paymentRow;
  },
}));
mock.module('@/features/cash-registers/data/get-store-cash-settings.data', () => ({
  getStoreCashSettingsData: async () => {
    record('readMode');
    return { mode: settingsMode };
  },
}));
mock.module('@/features/stores/data/lock-branches-for-stock.data', () => ({
  lockOpenBranchForStockData: async () => {
    record('lockBranch');
    return branchOpen;
  },
}));
mock.module('@/features/cash-registers/data/list-openable-registers.data', () => ({
  listOpenableRegistersData: async () => {
    record('listOpenable');
    return openableStatus ? [{ id: REGISTER_ID, status: openableStatus }] : [];
  },
}));
mock.module('@/features/cash-registers/data/get-open-cash-shift-id-of-register.data', () => ({
  getOpenCashShiftIdOfRegisterData: async (_tx: unknown, registerId: string) => {
    record('readOpenShift', registerId);
    return openShiftId;
  },
}));
mock.module('@/features/cash-registers/data/cash-movement.data', () => ({
  createCashMovementData: async (_tx: unknown, input: Record<string, unknown>) => {
    record('createMovement', input);
    return { id: 'movement-new' };
  },
  getCashShiftExpectedRevealedAtData: async () => {
    record('readRevealedAt');
    return revealedAt;
  },
}));
mock.module('@/features/cash-registers/data/record-register-cash-between-shifts.data', () => ({
  recordRegisterCashBetweenShiftsData: async (_tx: unknown, input: Record<string, unknown>) => {
    record('recordBetweenShifts', input);
  },
}));
mock.module('@/features/cash-registers/data/supplier-payment.data', () => ({
  createSupplierPaymentData: async (_tx: unknown, input: Record<string, unknown>) => {
    record('createPayment', input);
    return { id: 'payment-new' };
  },
  updateSupplierPaymentData: async (_tx: unknown, id: string, input: Record<string, unknown>) => {
    record('updatePayment', id, input);
  },
  markSupplierPaymentPaidData: async (_tx: unknown, id: string, input: Record<string, unknown>) => {
    record('markPaid', id, input);
  },
  cancelSupplierPaymentData: async (_tx: unknown, id: string, input: Record<string, unknown>) => {
    record('cancelPayment', id, input);
  },
  reopenSupplierPaymentData: async () => {},
  isCashRegisterArchivedData: async () => false,
}));

const { assignSupplierPaymentService } = await import('@/features/cash-registers/services/assign-supplier-payment.service');
const { updateSupplierPaymentService } = await import('@/features/cash-registers/services/update-supplier-payment.service');
const { paySupplierPaymentService } = await import('@/features/cash-registers/services/pay-supplier-payment.service');
const { cancelSupplierPaymentService } = await import('@/features/cash-registers/services/cancel-supplier-payment.service');

beforeEach(() => {
  calls = [];
  notified = [];
  transactions = 0;
  settingsMode = 'OPTIONAL';
  branchOpen = true;
  registerRow = { id: REGISTER_ID, storeId: STORE_ID, branchId: BRANCH_ID, deletedAt: null };
  openableStatus = 'FREE';
  openShiftId = null;
  shiftRow = { id: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status: 'OPEN', openedByUserId: CASHIER_ID };
  revealedAt = null;
  paymentRow = { id: PAYMENT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status: 'PENDING', assignedAmount: 90000, supplierName: 'Arcor' };
});

async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

const assignInput = (overrides: Record<string, unknown> = {}) => ({
  storeId: STORE_ID,
  registerId: REGISTER_ID,
  branchId: BRANCH_ID,
  supplierName: 'Arcor',
  assignedAmount: 90000,
  note: null,
  contributeNow: false,
  ...overrides,
});
const updateInput = (overrides: Record<string, unknown> = {}) => ({
  storeId: STORE_ID,
  supplierPaymentId: PAYMENT_ID,
  supplierName: 'Arcor SA',
  assignedAmount: 91000,
  note: 'Corregido',
  ...overrides,
});
const payInput = (overrides: Record<string, unknown> = {}) => ({
  storeId: STORE_ID,
  supplierPaymentId: PAYMENT_ID,
  registerId: REGISTER_ID,
  paidAmount: 92000,
  reason: null,
  ...overrides,
});
const cancelInput = (overrides: Record<string, unknown> = {}) => ({ storeId: STORE_ID, supplierPaymentId: PAYMENT_ID, reason: 'Ya no hace falta', ...overrides });

const ADMIN = { userId: 'owner-1' };
const CASHIER = { userId: CASHIER_ID, isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false };
const OTHER_CASHIER = { ...CASHIER, userId: 'cashier-2' };
const SUPERVISOR = { userId: 'supervisor-1', isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: true };
const OWNER = { userId: 'owner-1', isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true };

describe('every service: the release flag', () => {
  it('a store outside the preview list is rejected with NOT_AVAILABLE before any transaction', async () => {
    const errors = await Promise.all([
      rejectionOf(assignSupplierPaymentService(assignInput({ storeId: NON_PREVIEW_STORE_ID }) as never, ADMIN)),
      rejectionOf(assignSupplierPaymentService(assignInput({ storeId: NON_PREVIEW_STORE_ID, contributeNow: true }) as never, ADMIN)),
      rejectionOf(updateSupplierPaymentService(updateInput({ storeId: NON_PREVIEW_STORE_ID }), ADMIN)),
      rejectionOf(paySupplierPaymentService(payInput({ storeId: NON_PREVIEW_STORE_ID }), OWNER)),
      rejectionOf(cancelSupplierPaymentService(cancelInput({ storeId: NON_PREVIEW_STORE_ID }), ADMIN)),
    ]);

    expect(errors.every((message) => message === CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE)).toBe(true);
    expect(errors).toHaveLength(5);
    expect(transactions).toBe(0);
    expect(calls).toEqual([]);
    expect(notified).toEqual([]);
  });
});

describe('assign: rejections', () => {
  it('"Sin cajas" (DISABLED) rejects WITHOUT a contribution, and writes nothing', async () => {
    settingsMode = 'DISABLED';

    const error = await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow: false }) as never, ADMIN));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);
    expect(names()).not.toContain('createPayment');
    expect(names()).not.toContain('lockRegister');
    expect(notified).toEqual([]);
  });

  it('"Sin cajas" (DISABLED) rejects WITH a contribution too: no money moves', async () => {
    settingsMode = 'DISABLED';

    const error = await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.DISABLED);
    expect(names()).not.toContain('createMovement');
    expect(names()).not.toContain('recordBetweenShifts');
    expect(names()).not.toContain('createPayment');
  });

  it('a branch that is not open (archived or gone) rejects with the branch error', async () => {
    branchOpen = false;
    const error = await rejectionOf(assignSupplierPaymentService(assignInput() as never, ADMIN));
    expect(error).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    expect(names()).not.toContain('createPayment');
  });

  it('a register that does not exist rejects with REGISTER_UNAVAILABLE', async () => {
    registerRow = null;
    expect(await rejectionOf(assignSupplierPaymentService(assignInput() as never, ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    expect(names()).not.toContain('createPayment');
  });

  it('an ARCHIVED register rejects (with and without a contribution): never a pending payment on it', async () => {
    registerRow = { id: REGISTER_ID, storeId: STORE_ID, branchId: BRANCH_ID, deletedAt: new Date('2026-11-01T00:00:00Z') };

    for (const contributeNow of [false, true]) {
      calls = [];
      const error = await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow }) as never, ADMIN));
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
      expect(names()).not.toContain('createPayment');
      expect(names()).not.toContain('recordBetweenShifts');
      expect(names()).not.toContain('createMovement');
    }
  });

  it('a register of another store or of another branch rejects', async () => {
    registerRow = { id: REGISTER_ID, storeId: 'store-other', branchId: BRANCH_ID, deletedAt: null };
    expect(await rejectionOf(assignSupplierPaymentService(assignInput() as never, ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);

    registerRow = { id: REGISTER_ID, storeId: STORE_ID, branchId: 'branch-other', deletedAt: null };
    expect(await rejectionOf(assignSupplierPaymentService(assignInput() as never, ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
  });

  it('a register blocked by the plan rejects (with and without a contribution)', async () => {
    openableStatus = 'PLAN_BLOCKED';

    for (const contributeNow of [false, true]) {
      const error = await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow }) as never, ADMIN));
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    }
    expect(names()).not.toContain('createPayment');
    expect(names()).not.toContain('createMovement');
  });

  it('a register that is not in the openable list rejects', async () => {
    openableStatus = null;
    expect(await rejectionOf(assignSupplierPaymentService(assignInput() as never, ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
  });

  it('contribution on a register in use with no OPEN shift (closed meanwhile): SHIFT_NOT_OPEN, nothing written', async () => {
    openableStatus = 'IN_USE';
    openShiftId = null;

    const error = await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    expect(names()).not.toContain('createMovement');
    expect(names()).not.toContain('createPayment');
  });

  it('contribution: the shift re-validated under SHARE is not OPEN (closed, CONFLICT) or of another register: SHIFT_NOT_OPEN', async () => {
    openableStatus = 'IN_USE';
    openShiftId = SHIFT_ID;

    for (const patch of [{ status: 'CLOSED' }, { status: 'CONFLICT' }, { registerId: 'register-other' }]) {
      shiftRow = { id: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status: 'OPEN', openedByUserId: CASHIER_ID, ...patch };
      calls = [];
      const error = await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN));
      expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
      expect(names()).not.toContain('createMovement');
      expect(names()).not.toContain('createPayment');
    }

    shiftRow = null;
    expect(await rejectionOf(assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN))).toBe(
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
    );
  });
});

describe('assign: what it writes', () => {
  it('without a contribution: only the pending payment; the register is taken SHARE (never raised later)', async () => {
    const result = await assignSupplierPaymentService(assignInput({ note: 'Entrega del lunes' }) as never, ADMIN);

    expect(result).toEqual({ supplierPaymentId: 'payment-new' });
    expect(names()).toEqual(['lockStore', 'readMode', 'lockBranch', 'lockRegister', 'listOpenable', 'createPayment']);
    expect(callOf('lockRegister')?.args).toEqual([REGISTER_ID, 'SHARE']);
    expect(callOf('createPayment')?.args[0]).toEqual({
      storeId: STORE_ID,
      registerId: REGISTER_ID,
      supplierName: 'Arcor',
      assignedAmount: 90000,
      note: 'Entrega del lunes',
      createdByUserId: 'owner-1',
    });
    expect(notified).toEqual([
      {
        kind: 'SUPPLIER_PAYMENT_ASSIGNED',
        storeId: STORE_ID,
        actorUserId: 'owner-1',
        registerId: REGISTER_ID,
        supplierPaymentId: 'payment-new',
        supplierName: 'Arcor',
        assignedAmount: 90000,
        contributed: false,
      },
    ]);
  });

  it('a pending payment on a register in use without a contribution also works (no shift is touched)', async () => {
    openableStatus = 'IN_USE';
    await assignSupplierPaymentService(assignInput() as never, ADMIN);
    expect(names()).not.toContain('readOpenShift');
    expect(names()).not.toContain('lockShift');
    expect(names()).toContain('createPayment');
  });

  it('contribution on a register in use: an OWNER_CONTRIBUTION income in the OPEN shift, then the payment', async () => {
    openableStatus = 'IN_USE';
    openShiftId = SHIFT_ID;

    await assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN);

    expect(names()).toEqual([
      'lockStore',
      'readMode',
      'lockBranch',
      'lockRegister',
      'listOpenable',
      'readOpenShift',
      'lockShift',
      'readRevealedAt',
      'createMovement',
      'createPayment',
    ]);
    expect(callOf('lockRegister')?.args).toEqual([REGISTER_ID, 'NO KEY UPDATE']);
    expect(callOf('readOpenShift')?.args).toEqual([REGISTER_ID]);
    expect(callOf('lockShift')?.args).toEqual([SHIFT_ID, 'SHARE']);
    expect(callOf('createMovement')?.args[0]).toEqual({
      storeId: STORE_ID,
      registerId: REGISTER_ID,
      shiftId: SHIFT_ID,
      type: 'INCOME',
      category: 'OWNER_CONTRIBUTION',
      amount: 90000,
      reason: 'Aporte para pago a proveedor: Arcor',
      supplierName: null,
      createdByUserId: 'owner-1',
      recordedAfterReveal: false,
    });
    expect(names()).not.toContain('recordBetweenShifts');
    expect(notified[0]).toMatchObject({ kind: 'SUPPLIER_PAYMENT_ASSIGNED', contributed: true });
  });

  it('contribution on a register in use after the expected cash was revealed: the income is marked recordedAfterReveal', async () => {
    openableStatus = 'IN_USE';
    openShiftId = SHIFT_ID;
    revealedAt = new Date('2026-11-17T12:00:00Z');

    await assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN);

    expect(callOf('createMovement')?.args[0]).toMatchObject({ recordedAfterReveal: true });
  });

  it('contribution on a FREE register: raises lastClosedCash (income without a shift); no shift is read or locked', async () => {
    openableStatus = 'FREE';

    await assignSupplierPaymentService(assignInput({ contributeNow: true }) as never, ADMIN);

    expect(names()).toEqual(['lockStore', 'readMode', 'lockBranch', 'lockRegister', 'listOpenable', 'recordBetweenShifts', 'createPayment']);
    expect(callOf('lockRegister')?.args).toEqual([REGISTER_ID, 'NO KEY UPDATE']);
    expect(callOf('recordBetweenShifts')?.args[0]).toEqual({
      storeId: STORE_ID,
      registerId: REGISTER_ID,
      type: 'INCOME',
      category: 'OWNER_CONTRIBUTION',
      amount: 90000,
      reason: 'Aporte para pago a proveedor: Arcor',
      createdByUserId: 'owner-1',
    });
    expect(names()).not.toContain('createMovement');
  });

  it('a failure inside the transaction announces nothing', async () => {
    registerRow = null;
    await rejectionOf(assignSupplierPaymentService(assignInput() as never, ADMIN));
    expect(notified).toEqual([]);
  });
});

describe('pay: the shift', () => {
  it('a register with no OPEN shift: SUPPLIER_PAYMENT_SHIFT_REQUIRED; the shift is read for THAT register only', async () => {
    openShiftId = null;

    const error = await rejectionOf(paySupplierPaymentService(payInput(), OWNER));

    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_SHIFT_REQUIRED);
    expect(callOf('readOpenShift')?.args).toEqual([REGISTER_ID]);
    expect(names()).not.toContain('lockPayment');
    expect(names()).not.toContain('createMovement');
    expect(notified).toEqual([]);
  });

  it('the shift under SHARE is a CONFLICT (not OPEN): SHIFT_NOT_OPEN, even if the read found it', async () => {
    openShiftId = SHIFT_ID;
    shiftRow = { id: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status: 'CONFLICT', openedByUserId: CASHIER_ID };

    expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    expect(names()).not.toContain('createMovement');
  });

  it('the shift closed in between, of another register or of another store: SHIFT_NOT_OPEN', async () => {
    openShiftId = SHIFT_ID;

    for (const patch of [{ status: 'CLOSED' }, { registerId: 'register-other' }, { storeId: 'store-other' }]) {
      shiftRow = { id: SHIFT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status: 'OPEN', openedByUserId: CASHIER_ID, ...patch };
      expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    }
    shiftRow = null;
    expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN);
    expect(names()).not.toContain('createMovement');
  });
});

describe('pay: who can pay', () => {
  beforeEach(() => {
    openShiftId = SHIFT_ID;
  });

  it('the cashier of the open shift, with "Movimientos de caja": can', async () => {
    expect(await rejectionOf(paySupplierPaymentService(payInput(), CASHIER))).toBeNull();
    expect(names()).toContain('createMovement');
  });

  it('the cashier of the shift WITHOUT "Movimientos de caja": FORBIDDEN, nothing written', async () => {
    const error = await rejectionOf(paySupplierPaymentService(payInput(), { ...CASHIER, canRecordMovements: false }));
    expect(error).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(names()).not.toContain('lockPayment');
    expect(names()).not.toContain('createMovement');
    expect(notified).toEqual([]);
  });

  it('another cashier with the permission who does not supervise: FORBIDDEN', async () => {
    expect(await rejectionOf(paySupplierPaymentService(payInput(), OTHER_CASHIER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN);
    expect(names()).not.toContain('createMovement');
  });

  it('a supervisor (not the shift\'s cashier) with the permission: can', async () => {
    expect(await rejectionOf(paySupplierPaymentService(payInput(), SUPERVISOR))).toBeNull();
    expect(names()).toContain('createMovement');
  });

  it('a supervisor without "Movimientos de caja": FORBIDDEN (paying is a movement)', async () => {
    expect(await rejectionOf(paySupplierPaymentService(payInput(), { ...SUPERVISOR, canRecordMovements: false }))).toBe(
      CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN,
    );
  });

  it('the owner: can', async () => {
    expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBeNull();
  });
});

describe('pay: the payment', () => {
  beforeEach(() => {
    openShiftId = SHIFT_ID;
  });

  it('a payment that does not exist: SUPPLIER_PAYMENT_NOT_FOUND', async () => {
    paymentRow = null;
    expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(names()).not.toContain('createMovement');
  });

  it('a payment of ANOTHER register than the shift\'s: SUPPLIER_PAYMENT_NOT_FOUND, nothing written', async () => {
    paymentRow = { id: PAYMENT_ID, storeId: STORE_ID, registerId: 'register-other', status: 'PENDING', assignedAmount: 100, supplierName: 'Arcor' };

    expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(names()).not.toContain('createMovement');
    expect(names()).not.toContain('markPaid');
    expect(notified).toEqual([]);
  });

  it('a payment of another store: SUPPLIER_PAYMENT_NOT_FOUND', async () => {
    paymentRow = { id: PAYMENT_ID, storeId: 'store-other', registerId: REGISTER_ID, status: 'PENDING', assignedAmount: 100, supplierName: 'Arcor' };
    expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
  });

  it('a payment already PAID or CANCELLED: SUPPLIER_PAYMENT_NOT_PENDING, no second expense', async () => {
    for (const status of ['PAID', 'CANCELLED'] as const) {
      calls = [];
      paymentRow = { id: PAYMENT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status, assignedAmount: 100, supplierName: 'Arcor' };
      expect(await rejectionOf(paySupplierPaymentService(payInput(), OWNER))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
      expect(names()).not.toContain('createMovement');
      expect(names()).not.toContain('markPaid');
    }
    expect(notified).toEqual([]);
  });
});

describe('pay: what it writes', () => {
  beforeEach(() => {
    openShiftId = SHIFT_ID;
  });

  it('the expense takes the PAID amount, the supplier and the link; the payment is marked paid with that amount', async () => {
    const result = await paySupplierPaymentService(payInput({ paidAmount: 92000 }), CASHIER);

    expect(result).toEqual({ supplierPaymentId: PAYMENT_ID, movementId: 'movement-new', shiftId: SHIFT_ID });
    expect(names()).toEqual(['lockStore', 'readOpenShift', 'lockShift', 'lockPayment', 'readRevealedAt', 'createMovement', 'markPaid']);
    expect(callOf('lockShift')?.args).toEqual([SHIFT_ID, 'SHARE']);
    expect(callOf('createMovement')?.args[0]).toEqual({
      storeId: STORE_ID,
      registerId: REGISTER_ID,
      shiftId: SHIFT_ID,
      type: 'EXPENSE',
      category: 'SUPPLIER_PAYMENT',
      amount: 92000,
      reason: SUPPLIER_PAYMENT_PAID_REASON,
      supplierName: 'Arcor',
      supplierPaymentId: PAYMENT_ID,
      createdByUserId: CASHIER_ID,
      recordedAfterReveal: false,
    });
    expect(callOf('markPaid')?.args).toEqual([PAYMENT_ID, { paidAmount: 92000, resolvedByUserId: CASHIER_ID }]);
  });

  it('an empty or blank reason becomes the default one; a typed reason is kept trimmed', async () => {
    await paySupplierPaymentService(payInput({ reason: '   ' }), OWNER);
    expect(callOf('createMovement')?.args[0]).toMatchObject({ reason: SUPPLIER_PAYMENT_PAID_REASON });

    calls = [];
    await paySupplierPaymentService(payInput({ reason: '  Pagado, que quede www.arcor.com  ' }), OWNER);
    expect(callOf('createMovement')?.args[0]).toMatchObject({ reason: 'Pagado, que quede www.arcor.com' });
  });

  it('after the expected cash was revealed: the expense is recordedAfterReveal', async () => {
    revealedAt = new Date('2026-11-17T12:00:00Z');
    await paySupplierPaymentService(payInput(), OWNER);
    expect(callOf('createMovement')?.args[0]).toMatchObject({ recordedAfterReveal: true });
  });

  it('announces SUPPLIER_PAYMENT_PAID (not MOVEMENT_CREATED) with the assigned and paid amounts, after the commit', async () => {
    await paySupplierPaymentService(payInput({ paidAmount: 92000 }), CASHIER);

    expect(notified).toEqual([
      {
        kind: 'SUPPLIER_PAYMENT_PAID',
        storeId: STORE_ID,
        actorUserId: CASHIER_ID,
        shiftId: SHIFT_ID,
        registerId: REGISTER_ID,
        supplierPaymentId: PAYMENT_ID,
        movementId: 'movement-new',
        supplierName: 'Arcor',
        assignedAmount: 90000,
        paidAmount: 92000,
      },
    ]);
  });

  it('paying the exact assigned amount is allowed (the event carries both, equal)', async () => {
    await paySupplierPaymentService(payInput({ paidAmount: 90000 }), OWNER);
    expect(notified[0]).toMatchObject({ assignedAmount: 90000, paidAmount: 90000 });
  });
});

describe('correct (update)', () => {
  it('only a PENDING payment of the store: updates supplier, amount and note, and announces before and after', async () => {
    const result = await updateSupplierPaymentService(updateInput(), ADMIN);

    expect(result).toEqual({ supplierPaymentId: PAYMENT_ID });
    expect(names()).toEqual(['lockStore', 'lockPayment', 'updatePayment']);
    expect(callOf('updatePayment')?.args).toEqual([PAYMENT_ID, { supplierName: 'Arcor SA', assignedAmount: 91000, note: 'Corregido' }]);
    expect(notified).toEqual([
      {
        kind: 'SUPPLIER_PAYMENT_UPDATED',
        storeId: STORE_ID,
        actorUserId: 'owner-1',
        registerId: REGISTER_ID,
        supplierPaymentId: PAYMENT_ID,
        before: { supplierName: 'Arcor', assignedAmount: 90000 },
        after: { supplierName: 'Arcor SA', assignedAmount: 91000 },
      },
    ]);
  });

  it('works whatever the store mode (it never reads it: also in "Sin cajas")', async () => {
    settingsMode = 'DISABLED';
    expect(await rejectionOf(updateSupplierPaymentService(updateInput(), ADMIN))).toBeNull();
    expect(names()).not.toContain('readMode');
  });

  it('a PAID or CANCELLED payment is rejected with NOT_PENDING and not touched', async () => {
    for (const status of ['PAID', 'CANCELLED'] as const) {
      calls = [];
      paymentRow = { id: PAYMENT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status, assignedAmount: 100, supplierName: 'Arcor' };
      expect(await rejectionOf(updateSupplierPaymentService(updateInput(), ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
      expect(names()).not.toContain('updatePayment');
    }
    expect(notified).toEqual([]);
  });

  it('a payment that does not exist, or of another store: NOT_FOUND', async () => {
    paymentRow = null;
    expect(await rejectionOf(updateSupplierPaymentService(updateInput(), ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);

    paymentRow = { id: PAYMENT_ID, storeId: 'store-other', registerId: REGISTER_ID, status: 'PENDING', assignedAmount: 100, supplierName: 'Arcor' };
    expect(await rejectionOf(updateSupplierPaymentService(updateInput(), ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(names()).not.toContain('updatePayment');
  });

  it('never touches money: no movement, no register, no shift', async () => {
    await updateSupplierPaymentService(updateInput(), ADMIN);
    for (const forbidden of ['createMovement', 'recordBetweenShifts', 'lockRegister', 'lockShift']) expect(names()).not.toContain(forbidden);
  });
});

describe('cancel', () => {
  it('a PENDING payment: marked cancelled with the reason and who, announced with the reason', async () => {
    const result = await cancelSupplierPaymentService(cancelInput(), ADMIN);

    expect(result).toEqual({ supplierPaymentId: PAYMENT_ID });
    expect(names()).toEqual(['lockStore', 'lockPayment', 'cancelPayment']);
    expect(callOf('cancelPayment')?.args).toEqual([PAYMENT_ID, { cancelReason: 'Ya no hace falta', resolvedByUserId: 'owner-1' }]);
    expect(notified).toEqual([
      {
        kind: 'SUPPLIER_PAYMENT_CANCELLED',
        storeId: STORE_ID,
        actorUserId: 'owner-1',
        registerId: REGISTER_ID,
        supplierPaymentId: PAYMENT_ID,
        supplierName: 'Arcor',
        assignedAmount: 90000,
        reason: 'Ya no hace falta',
      },
    ]);
  });

  it('works in "Sin cajas" (it never reads the mode) and never moves money', async () => {
    settingsMode = 'DISABLED';
    expect(await rejectionOf(cancelSupplierPaymentService(cancelInput(), ADMIN))).toBeNull();
    for (const forbidden of ['readMode', 'createMovement', 'recordBetweenShifts', 'lockRegister']) expect(names()).not.toContain(forbidden);
  });

  it('a PAID or CANCELLED payment: NOT_PENDING, not touched', async () => {
    for (const status of ['PAID', 'CANCELLED'] as const) {
      calls = [];
      paymentRow = { id: PAYMENT_ID, storeId: STORE_ID, registerId: REGISTER_ID, status, assignedAmount: 100, supplierName: 'Arcor' };
      expect(await rejectionOf(cancelSupplierPaymentService(cancelInput(), ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_PENDING);
      expect(names()).not.toContain('cancelPayment');
    }
    expect(notified).toEqual([]);
  });

  it('a payment that does not exist, or of another store: NOT_FOUND', async () => {
    paymentRow = null;
    expect(await rejectionOf(cancelSupplierPaymentService(cancelInput(), ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);

    paymentRow = { id: PAYMENT_ID, storeId: 'store-other', registerId: REGISTER_ID, status: 'PENDING', assignedAmount: 100, supplierName: 'Arcor' };
    expect(await rejectionOf(cancelSupplierPaymentService(cancelInput(), ADMIN))).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
  });
});
