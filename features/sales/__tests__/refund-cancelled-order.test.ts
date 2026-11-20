/**
 * Regression test for docs/inventory-cancel-refund.md, hallazgo 6 (resolved as a
 * deliberate product decision, 2026-10-10): refunding money must be possible even
 * after an order has been cancelled — before this fix, createOrderRefundService
 * unconditionally rejected any refund on a CANCELLED order
 * (`throw new Error('CANNOT_REFUND_CANCELLED_ORDER')`), permanently stranding the
 * customer's money whenever an order was cancelled without a full money refund
 * first. Money refunds and stock restocking are independent concerns — the restock
 * cap per OrderItem (hallazgos 1/2) already makes it safe to call
 * restockOrderInventoryData again after a cancellation that restocked everything.
 *
 * Mocks `@/lib/prisma` (createOrderRefundService opens its own
 * `prisma.$transaction`) plus the individual data-layer functions it calls —
 * same convention as cancel-order-concurrency.test.ts.
 */
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockTransaction = vi.fn((callback: (tx: unknown) => unknown) => callback({}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: (callback: (tx: unknown) => unknown) => mockTransaction(callback),
  },
}));

const mockGetOrderForRefundData = vi.fn();
vi.mock('@/features/sales/data/get-order-for-refund.data', () => ({
  getOrderForRefundData: (...args: unknown[]) => mockGetOrderForRefundData(...args),
}));

const mockSumSucceededOrderRefundsData = vi.fn();
vi.mock('@/features/sales/data/sum-succeeded-order-refunds.data', () => ({
  sumSucceededOrderRefundsData: (...args: unknown[]) => mockSumSucceededOrderRefundsData(...args),
}));

const mockCreateOrderRefundData = vi.fn();
vi.mock('@/features/sales/data/create-order-refund.data', () => ({
  createOrderRefundData: (...args: unknown[]) => mockCreateOrderRefundData(...args),
}));

const mockRecalculateOrderPaymentStatus = vi.fn();
vi.mock('@/features/sales/data/recalculate-order-payment-status.data', () => ({
  recalculateOrderPaymentStatus: (...args: unknown[]) => mockRecalculateOrderPaymentStatus(...args),
}));

const mockRestockOrderInventoryData = vi.fn();
vi.mock('@/features/sales/data/restock-order-inventory.data', () => ({
  restockOrderInventoryData: (...args: unknown[]) => mockRestockOrderInventoryData(...args),
}));

vi.mock('@/features/sales/data/lock-order-for-update.data', () => ({
  lockOrderForUpdateData: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/features/sales/data/get-order-items-returned-quantities.data', () => ({
  getOrderItemsReturnedQuantitiesData: vi.fn().mockResolvedValue(new Map()),
}));

vi.mock('@/features/sales/data/create-order-refund-items.data', () => ({
  createOrderRefundItemsData: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/features/sales/data/insert-order-event.data', () => ({
  insertOrderEventData: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: vi.fn().mockResolvedValue(undefined),
}));

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service';

const ORDER_ID = 'order-001';

function buildCancelledOrder() {
  return {
    id: ORDER_ID,
    storeId: 'store-001',
    currency: 'ARS',
    lifecycleStatus: 'CANCELLED' as const,
    paidTotal: new Prisma.Decimal(100),
    items: [
      {
        id: 'item-1',
        productNameSnapshot: 'Producto',
        variantId: 'variant-1',
        quantity: 2,
        lineTotal: new Prisma.Decimal(100),
        fulfillment: { branchId: 'branch-1' },
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockTransaction.mockImplementation((callback: (tx: unknown) => unknown) => callback({}));
  mockSumSucceededOrderRefundsData.mockResolvedValue(new Prisma.Decimal(0));
  mockCreateOrderRefundData.mockResolvedValue({ id: 'refund-1' });
  mockRecalculateOrderPaymentStatus.mockResolvedValue('PARTIALLY_REFUNDED');
});

describe('createOrderRefundService — refunding a cancelled order (hallazgo 6)', () => {
  it('succeeds on a CANCELLED order instead of throwing CANNOT_REFUND_CANCELLED_ORDER', async () => {
    mockGetOrderForRefundData.mockResolvedValue(buildCancelledOrder());

    const result = await createOrderRefundService({
      orderId: ORDER_ID,
      amount: new Prisma.Decimal(50),
      actorUserId: 'user-1',
      returnToStock: false,
    });

    expect(result.refund.id).toBe('refund-1');
    expect(mockCreateOrderRefundData).toHaveBeenCalled();
    // Stock restocking stays opt-in via returnToStock — refunding money alone
    // (the default) must not trigger a restock as a side effect.
    expect(mockRestockOrderInventoryData).not.toHaveBeenCalled();
  });

  it('still rejects when the requested amount exceeds the refundable balance, cancelled or not', async () => {
    mockGetOrderForRefundData.mockResolvedValue(buildCancelledOrder());
    mockSumSucceededOrderRefundsData.mockResolvedValue(new Prisma.Decimal(90));

    await expect(
      createOrderRefundService({
        orderId: ORDER_ID,
        amount: new Prisma.Decimal(50), // only 10 left refundable (100 - 90)
        actorUserId: 'user-1',
      })
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE);

    expect(mockCreateOrderRefundData).not.toHaveBeenCalled();
  });

  it('can still restock on a cancelled order when explicitly requested — capped by hallazgo 1/2, never double-restocks', async () => {
    mockGetOrderForRefundData.mockResolvedValue(buildCancelledOrder());

    await createOrderRefundService({
      orderId: ORDER_ID,
      amount: new Prisma.Decimal(50),
      actorUserId: 'user-1',
      items: [{ orderItemId: 'item-1', quantity: 2 }],
      returnToStock: true,
    });

    expect(mockRestockOrderInventoryData).toHaveBeenCalledTimes(1);
    const call = mockRestockOrderInventoryData.mock.calls[0][0];
    expect(call.orderId).toBe(ORDER_ID);
    expect(call.orderRefundId).toBe('refund-1');
  });
});

describe('createOrderRefundService — server-side amount validation (final audit, hallazgo 8)', () => {
  // refundOrderSchema (`.positive()`) only runs client-side in the refund dialog —
  // it is not re-validated anywhere server-side, so the service itself must reject
  // a non-positive amount directly, independent of the UI.
  it('rejects a zero amount before touching the database', async () => {
    mockGetOrderForRefundData.mockResolvedValue(buildCancelledOrder());

    await expect(
      createOrderRefundService({
        orderId: ORDER_ID,
        amount: new Prisma.Decimal(0),
        actorUserId: 'user-1',
      })
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.REFUND_AMOUNT_MUST_BE_POSITIVE);

    expect(mockGetOrderForRefundData).not.toHaveBeenCalled();
    expect(mockCreateOrderRefundData).not.toHaveBeenCalled();
  });

  it('rejects a negative amount — without this, it would inflate refundableBalance for every later refund', async () => {
    mockGetOrderForRefundData.mockResolvedValue(buildCancelledOrder());

    await expect(
      createOrderRefundService({
        orderId: ORDER_ID,
        amount: new Prisma.Decimal(-50),
        actorUserId: 'user-1',
      })
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.REFUND_AMOUNT_MUST_BE_POSITIVE)

    expect(mockCreateOrderRefundData).not.toHaveBeenCalled();
  });
});
