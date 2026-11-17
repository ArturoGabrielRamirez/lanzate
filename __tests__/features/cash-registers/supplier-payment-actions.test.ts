/**
 * Supplier payment server actions — Unit Tests (cash registers stage 16, spec §4.8, §7)
 *
 * Without a database: auth, the store access guard, the lookups of the payment
 * and the register, and the four services are mocked. What is pinned down:
 * - assign, correct and cancel ask for `can_supervise_cash_registers`; pay asks
 *   for `can_record_cash_movements`; the owner always passes; without the flag
 *   the employee is rejected BEFORE the service;
 * - the permission is checked against the store READ ON THE SERVER (the
 *   payment's or the register's), never one the client sends;
 * - a payment or register that does not exist answers its own error without
 *   asking for access;
 * - what reaches the service: validated input, unknown keys stripped, the
 *   register of `pay` comes from the payment row, the actor from the session;
 * - the schema runs before the guard (a bad amount never reaches the service);
 * - the pay action passes the actor's supervisor / cashier flags (the service
 *   decides on them).
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

const STORE_ID = 'store-1';
const OTHER_STORE_ID = 'store-2';

let isOwner = false;
let permissions: Record<string, boolean> = {};
let accessCalls: Array<{ storeId: string; permission: string | undefined }> = [];
let serviceCalls: Array<{ name: string; input: Record<string, unknown>; actor: unknown }> = [];
let paymentTargets: { storeId: string; registerId: string; branchId: string } | null = {
  storeId: STORE_ID,
  registerId: 'register-1',
  branchId: 'branch-1',
};
let registerTargets: { storeId: string; branchId: string } | null = { storeId: STORE_ID, branchId: 'branch-1' };

mock.module('next/cache', () => ({ revalidatePath: () => {} }));
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }),
}));
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async (storeId: string, _userId: string, permission?: string) => {
    accessCalls.push({ storeId, permission });
    if (!isOwner && permission && !permissions[permission]) throw new Error('errors.forbidden');
    return { isOwner, permissions };
  },
}));
mock.module('@/features/cash-registers/data/supplier-payment.data', () => ({
  getSupplierPaymentLockTargetsData: async () => paymentTargets,
}));
mock.module('@/features/cash-registers/data/get-cash-register-lock-targets.data', () => ({
  getCashRegisterLockTargetsData: async () => registerTargets,
}));

const service = (name: string, result: Record<string, unknown>) => async (input: Record<string, unknown>, actor: unknown) => {
  serviceCalls.push({ name, input, actor });
  return result;
};
mock.module('@/features/cash-registers/services/assign-supplier-payment.service', () => ({
  assignSupplierPaymentService: service('assign', { supplierPaymentId: 'payment-new' }),
}));
mock.module('@/features/cash-registers/services/update-supplier-payment.service', () => ({
  updateSupplierPaymentService: service('update', { supplierPaymentId: 'payment-1' }),
}));
mock.module('@/features/cash-registers/services/pay-supplier-payment.service', () => ({
  paySupplierPaymentService: service('pay', { supplierPaymentId: 'payment-1', movementId: 'movement-1', shiftId: 'shift-1' }),
}));
mock.module('@/features/cash-registers/services/cancel-supplier-payment.service', () => ({
  cancelSupplierPaymentService: service('cancel', { supplierPaymentId: 'payment-1' }),
}));

const { assignSupplierPaymentAction } = await import('@/features/cash-registers/actions/assign-supplier-payment.action');
const { updateSupplierPaymentAction } = await import('@/features/cash-registers/actions/update-supplier-payment.action');
const { paySupplierPaymentAction } = await import('@/features/cash-registers/actions/pay-supplier-payment.action');
const { cancelSupplierPaymentAction } = await import('@/features/cash-registers/actions/cancel-supplier-payment.action');

beforeEach(() => {
  isOwner = false;
  permissions = {};
  accessCalls = [];
  serviceCalls = [];
  paymentTargets = { storeId: STORE_ID, registerId: 'register-1', branchId: 'branch-1' };
  registerTargets = { storeId: STORE_ID, branchId: 'branch-1' };
});

const assignInput = (overrides: Record<string, unknown> = {}) => ({
  registerId: 'register-1',
  supplierName: 'Arcor',
  assignedAmount: 90000,
  note: '',
  contributeNow: true,
  ...overrides,
});
const updateInput = (overrides: Record<string, unknown> = {}) => ({
  supplierPaymentId: 'payment-1',
  supplierName: 'Arcor',
  assignedAmount: 91000,
  note: 'Corregido',
  ...overrides,
});
const payInput = (overrides: Record<string, unknown> = {}) => ({ supplierPaymentId: 'payment-1', paidAmount: 92000, reason: '', ...overrides });
const cancelInput = (overrides: Record<string, unknown> = {}) => ({ supplierPaymentId: 'payment-1', reason: 'Ya no hace falta', ...overrides });

describe('assign: needs can_supervise_cash_registers', () => {
  it('an employee without it is rejected before the service', async () => {
    permissions = { can_record_cash_movements: true, can_operate_cash_register: true };

    const result = await assignSupplierPaymentAction(assignInput());

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_supervise_cash_registers' }]);
  });

  it('an employee with it passes; the service gets the store and branch read on the server, and the actor', async () => {
    permissions = { can_supervise_cash_registers: true };

    const result = await assignSupplierPaymentAction(assignInput({ storeId: OTHER_STORE_ID, branchId: 'hacker-branch', createdByUserId: 'x' }));

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual({ supplierPaymentId: 'payment-new' });
    expect(serviceCalls).toEqual([
      {
        name: 'assign',
        input: {
          storeId: STORE_ID,
          registerId: 'register-1',
          branchId: 'branch-1',
          supplierName: 'Arcor',
          assignedAmount: 90000,
          note: null,
          contributeNow: true,
        },
        actor: { userId: 'user-1' },
      },
    ]);
  });

  it('the owner always passes', async () => {
    isOwner = true;
    const result = await assignSupplierPaymentAction(assignInput({ contributeNow: false }));
    expect(result.hasError).toBe(false);
    expect(serviceCalls[0].input).toMatchObject({ contributeNow: false });
  });

  it('a register that does not exist: REGISTER_UNAVAILABLE, no access asked, no service', async () => {
    registerTargets = null;
    isOwner = true;

    const result = await assignSupplierPaymentAction(assignInput());

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.REGISTER_UNAVAILABLE);
    expect(accessCalls).toEqual([]);
    expect(serviceCalls).toEqual([]);
  });

  it('the register of another store: the access is asked for THAT store and rejected', async () => {
    registerTargets = { storeId: OTHER_STORE_ID, branchId: 'branch-9' };
    permissions = {};

    const result = await assignSupplierPaymentAction(assignInput());

    expect(result.hasError).toBe(true);
    expect(accessCalls).toEqual([{ storeId: OTHER_STORE_ID, permission: 'can_supervise_cash_registers' }]);
    expect(serviceCalls).toEqual([]);
  });

  it('a bad amount, a missing supplier or a missing contributeNow never reach the guard or the service', async () => {
    isOwner = true;

    const results = await Promise.all([
      assignSupplierPaymentAction(assignInput({ assignedAmount: 0 })),
      assignSupplierPaymentAction(assignInput({ assignedAmount: 10.123 })),
      assignSupplierPaymentAction(assignInput({ supplierName: '  ' })),
      assignSupplierPaymentAction(assignInput({ contributeNow: undefined })),
    ]);

    for (const result of results) expect(result.hasError).toBe(true);
    expect(accessCalls).toEqual([]);
    expect(serviceCalls).toEqual([]);
  });
});

describe('update: needs can_supervise_cash_registers, against the payment\'s store', () => {
  it('an employee without it: rejected', async () => {
    const result = await updateSupplierPaymentAction(updateInput());
    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_supervise_cash_registers' }]);
  });

  it('with the permission: passes; the store comes from the payment, not from the client', async () => {
    permissions = { can_supervise_cash_registers: true };

    const result = await updateSupplierPaymentAction(updateInput({ storeId: OTHER_STORE_ID }));

    expect(result.hasError).toBe(false);
    expect(serviceCalls).toEqual([
      {
        name: 'update',
        input: { storeId: STORE_ID, supplierPaymentId: 'payment-1', supplierName: 'Arcor', assignedAmount: 91000, note: 'Corregido' },
        actor: { userId: 'user-1' },
      },
    ]);
  });

  it('the owner always passes; an empty note goes as null', async () => {
    isOwner = true;
    await updateSupplierPaymentAction(updateInput({ note: '' }));
    expect(serviceCalls[0].input).toMatchObject({ note: null });
  });

  it('a payment that does not exist: SUPPLIER_PAYMENT_NOT_FOUND without asking for access', async () => {
    paymentTargets = null;
    isOwner = true;

    const result = await updateSupplierPaymentAction(updateInput());

    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(accessCalls).toEqual([]);
    expect(serviceCalls).toEqual([]);
  });

  it('the payment of a store the user has no permission in: asked for that store, rejected', async () => {
    paymentTargets = { storeId: OTHER_STORE_ID, registerId: 'register-9', branchId: 'branch-9' };
    permissions = {};

    const result = await updateSupplierPaymentAction(updateInput({ storeId: STORE_ID }));

    expect(result.hasError).toBe(true);
    expect(accessCalls).toEqual([{ storeId: OTHER_STORE_ID, permission: 'can_supervise_cash_registers' }]);
    expect(serviceCalls).toEqual([]);
  });

  it('an invalid amount never reaches the service', async () => {
    isOwner = true;
    const result = await updateSupplierPaymentAction(updateInput({ assignedAmount: -1 }));
    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });
});

describe('cancel: needs can_supervise_cash_registers, with a required reason', () => {
  it('an employee without it: rejected', async () => {
    permissions = { can_record_cash_movements: true };
    const result = await cancelSupplierPaymentAction(cancelInput());
    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_supervise_cash_registers' }]);
  });

  it('with the permission: passes with the trimmed reason', async () => {
    permissions = { can_supervise_cash_registers: true };

    const result = await cancelSupplierPaymentAction(cancelInput({ reason: '  Ya no hace falta  ' }));

    expect(result.hasError).toBe(false);
    expect(serviceCalls).toEqual([
      { name: 'cancel', input: { storeId: STORE_ID, supplierPaymentId: 'payment-1', reason: 'Ya no hace falta' }, actor: { userId: 'user-1' } },
    ]);
  });

  it('the owner always passes', async () => {
    isOwner = true;
    expect((await cancelSupplierPaymentAction(cancelInput())).hasError).toBe(false);
  });

  it('without a reason: rejected by the schema, no guard, no service', async () => {
    isOwner = true;
    const result = await cancelSupplierPaymentAction(cancelInput({ reason: '   ' }));
    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });

  it('a payment that does not exist: SUPPLIER_PAYMENT_NOT_FOUND', async () => {
    paymentTargets = null;
    isOwner = true;
    const result = await cancelSupplierPaymentAction(cancelInput());
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(serviceCalls).toEqual([]);
  });
});

describe('pay: needs can_record_cash_movements (not supervising)', () => {
  it('an employee without it is rejected, even a supervisor', async () => {
    permissions = { can_supervise_cash_registers: true, can_operate_cash_register: true };

    const result = await paySupplierPaymentAction(payInput());

    expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
    expect(accessCalls).toEqual([{ storeId: STORE_ID, permission: 'can_record_cash_movements' }]);
  });

  it('a cashier with it passes; the register comes from the payment row; the actor carries their flags', async () => {
    permissions = { can_record_cash_movements: true, can_operate_cash_register: true, can_supervise_cash_registers: false };

    const result = await paySupplierPaymentAction(payInput({ registerId: 'register-hacker', storeId: OTHER_STORE_ID }));

    expect(result.hasError).toBe(false);
    expect(result.payload).toEqual({ supplierPaymentId: 'payment-1', movementId: 'movement-1', shiftId: 'shift-1' });
    expect(serviceCalls).toEqual([
      {
        name: 'pay',
        input: { storeId: STORE_ID, supplierPaymentId: 'payment-1', registerId: 'register-1', paidAmount: 92000, reason: null },
        actor: { userId: 'user-1', isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false },
      },
    ]);
  });

  it('the owner always passes and acts as supervisor', async () => {
    isOwner = true;

    const result = await paySupplierPaymentAction(payInput());

    expect(result.hasError).toBe(false);
    expect(serviceCalls[0].actor).toEqual({ userId: 'user-1', isOwner: true, canOperate: true, canRecordMovements: true, isSupervisor: true });
  });

  it('a supervisor with the permission acts as supervisor', async () => {
    permissions = { can_record_cash_movements: true, can_supervise_cash_registers: true };
    await paySupplierPaymentAction(payInput());
    expect(serviceCalls[0].actor).toMatchObject({ isOwner: false, isSupervisor: true });
  });

  it('the reason travels trimmed, and a text with "que" and "www" arrives whole', async () => {
    isOwner = true;
    const reason = 'que se pague en www.proveedor.com';
    await paySupplierPaymentAction(payInput({ reason: `  ${reason} ` }));
    expect(serviceCalls[0].input).toMatchObject({ reason });
  });

  it('a payment that does not exist: SUPPLIER_PAYMENT_NOT_FOUND without asking for access', async () => {
    paymentTargets = null;
    isOwner = true;
    const result = await paySupplierPaymentAction(payInput());
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.SUPPLIER_PAYMENT_NOT_FOUND);
    expect(accessCalls).toEqual([]);
    expect(serviceCalls).toEqual([]);
  });

  it('the payment of another store: the permission is asked for that store', async () => {
    paymentTargets = { storeId: OTHER_STORE_ID, registerId: 'register-9', branchId: 'branch-9' };
    const result = await paySupplierPaymentAction(payInput());
    expect(result.hasError).toBe(true);
    expect(accessCalls).toEqual([{ storeId: OTHER_STORE_ID, permission: 'can_record_cash_movements' }]);
    expect(serviceCalls).toEqual([]);
  });

  it('a bad paid amount (0, 3 decimals, over the limit) never reaches the service', async () => {
    isOwner = true;
    const results = await Promise.all([
      paySupplierPaymentAction(payInput({ paidAmount: 0 })),
      paySupplierPaymentAction(payInput({ paidAmount: 1.001 })),
      paySupplierPaymentAction(payInput({ paidAmount: 100_000_000 })),
    ]);
    for (const result of results) expect(result.hasError).toBe(true);
    expect(serviceCalls).toEqual([]);
  });
});
