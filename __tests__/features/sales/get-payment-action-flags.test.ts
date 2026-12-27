/**
 * getPaymentActionFlags
 *
 * Which actions a payment gets in the footer of the payments card ("Cambiar método", "Anular pago"):
 * the permissions, the state of the payment and of the order, and the cash shift of the payment.
 */

import { describe, expect, it } from 'bun:test';

import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { OrderDetailCashContext } from '@/features/sales/types/order-detail.types';
import { getPaymentActionFlags } from '@/features/sales/utils/get-payment-action-flags';

const payment = (overrides: Record<string, unknown> = {}) => ({
  method: 'CASH',
  status: 'CAPTURED',
  cashShiftId: null as string | null,
  ...overrides,
});

const base = {
  orderLifecycleStatus: 'OPEN',
  canUpdateOrders: true,
  canProcessRefunds: true,
  cashContext: ORDER_DETAIL_NO_CASH_CONTEXT,
};

describe('getPaymentActionFlags', () => {
  it('a captured payment of an open order can be changed and voided', () => {
    expect(getPaymentActionFlags({ payment: payment(), ...base })).toMatchObject({ canChange: true, canVoid: true });
  });

  it('a payment that is not captured has no actions', () => {
    expect(getPaymentActionFlags({ payment: payment({ status: 'CANCELLED' }), ...base })).toMatchObject({
      canChange: false,
      canVoid: false,
    });
  });

  it('a cancelled order has no actions', () => {
    expect(getPaymentActionFlags({ payment: payment(), ...base, orderLifecycleStatus: 'CANCELLED' })).toMatchObject({
      canChange: false,
      canVoid: false,
    });
  });

  it('a completed order can change the method but not void the payment', () => {
    expect(getPaymentActionFlags({ payment: payment(), ...base, orderLifecycleStatus: 'COMPLETED' })).toMatchObject({
      canChange: true,
      canVoid: false,
    });
  });

  it('each action needs its permission', () => {
    expect(getPaymentActionFlags({ payment: payment(), ...base, canUpdateOrders: false })).toMatchObject({
      canChange: false,
      canVoid: true,
    });
    expect(getPaymentActionFlags({ payment: payment(), ...base, canProcessRefunds: false })).toMatchObject({
      canChange: true,
      canVoid: false,
    });
  });

  it('a real Mercado Pago payment goes back through a refund: no actions', () => {
    const mp = payment({ method: 'MERCADOPAGO', mpPaymentId: '123' });
    expect(getPaymentActionFlags({ payment: mp, ...base })).toMatchObject({ canChange: false, canVoid: false });
  });

  it("a payment of someone else's open shift has no actions for a non-supervisor", () => {
    const cashContext: OrderDetailCashContext = {
      ...ORDER_DETAIL_NO_CASH_CONTEXT,
      paymentShifts: {
        s1: { status: 'OPEN', isViewerShift: false, registerName: 'Caja', cashierName: 'Ana' },
      } as unknown as OrderDetailCashContext['paymentShifts'],
    };
    const flags = getPaymentActionFlags({ payment: payment({ cashShiftId: 's1' }), ...base, cashContext });
    expect(flags).toMatchObject({ canChange: false, canVoid: false });
    expect(flags.shiftAccess.allowed).toBe(false);
  });
});
