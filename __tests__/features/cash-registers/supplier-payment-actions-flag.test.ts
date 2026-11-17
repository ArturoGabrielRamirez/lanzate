/**
 * Supplier payment actions without the release flag — Unit Tests (cash
 * registers stage 16, spec §4.18)
 *
 * The four actions with the services REAL and a store outside the preview list
 * (the flag `CASH_REGISTERS_RELEASED` stays false): each answers
 * `NOT_AVAILABLE` and no transaction is ever opened. The owner passes the
 * permission here, so the rejection can only come from the flag.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { CASH_REGISTERS_PREVIEW_STORE_IDS, CASH_REGISTERS_RELEASED } from '@/features/cash-registers/constants/cash-registers-release.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';

const NON_PREVIEW_STORE_ID = 'store-outside-the-preview';

let transactions = 0;
let notified = 0;

mock.module('next/cache', () => ({ revalidatePath: () => {} }));
mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: async () => {
      transactions += 1;
      return null;
    },
  },
}));
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }),
}));
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async () => ({ isOwner: true, permissions: {} }),
}));
const noop = async () => {};
mock.module('@/features/cash-registers/data/supplier-payment.data', () => ({
  getSupplierPaymentLockTargetsData: async () => ({ storeId: NON_PREVIEW_STORE_ID, registerId: 'register-1', branchId: 'branch-1' }),
  createSupplierPaymentData: noop,
  updateSupplierPaymentData: noop,
  markSupplierPaymentPaidData: noop,
  cancelSupplierPaymentData: noop,
  reopenSupplierPaymentData: noop,
  isCashRegisterArchivedData: async () => false,
}));
mock.module('@/features/cash-registers/data/get-cash-register-lock-targets.data', () => ({
  getCashRegisterLockTargetsData: async () => ({ storeId: NON_PREVIEW_STORE_ID, branchId: 'branch-1' }),
}));
mock.module('@/features/cash-registers/services/notify-cash-event.service', () => ({
  notifyCashEvent: () => {
    notified += 1;
  },
}));

const { assignSupplierPaymentAction } = await import('@/features/cash-registers/actions/assign-supplier-payment.action');
const { updateSupplierPaymentAction } = await import('@/features/cash-registers/actions/update-supplier-payment.action');
const { paySupplierPaymentAction } = await import('@/features/cash-registers/actions/pay-supplier-payment.action');
const { cancelSupplierPaymentAction } = await import('@/features/cash-registers/actions/cancel-supplier-payment.action');

beforeEach(() => {
  transactions = 0;
  notified = 0;
});

describe('the four supplier payment actions without the flag', () => {
  it('the test store is really outside the preview list and the flag is off', () => {
    expect(CASH_REGISTERS_RELEASED).toBe(false);
    expect(CASH_REGISTERS_PREVIEW_STORE_IDS).not.toContain(NON_PREVIEW_STORE_ID);
  });

  it('assign: NOT_AVAILABLE, with and without contribution', async () => {
    for (const contributeNow of [true, false]) {
      const result = await assignSupplierPaymentAction({ registerId: 'register-1', supplierName: 'Arcor', assignedAmount: 100, contributeNow });
      expect(result.hasError).toBe(true);
      expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    }
    expect(transactions).toBe(0);
    expect(notified).toBe(0);
  });

  it('update: NOT_AVAILABLE', async () => {
    const result = await updateSupplierPaymentAction({ supplierPaymentId: 'payment-1', supplierName: 'Arcor', assignedAmount: 100 });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(transactions).toBe(0);
  });

  it('pay: NOT_AVAILABLE', async () => {
    const result = await paySupplierPaymentAction({ supplierPaymentId: 'payment-1', paidAmount: 100 });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(transactions).toBe(0);
  });

  it('cancel: NOT_AVAILABLE', async () => {
    const result = await cancelSupplierPaymentAction({ supplierPaymentId: 'payment-1', reason: 'Duplicado' });
    expect(result.hasError).toBe(true);
    expect(result.message).toBe(CASH_REGISTERS_ERROR_MESSAGES.NOT_AVAILABLE);
    expect(transactions).toBe(0);
    expect(notified).toBe(0);
  });
});
