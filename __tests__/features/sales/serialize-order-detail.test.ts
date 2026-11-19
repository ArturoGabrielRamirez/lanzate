/**
 * serializeOrderDetail — Decimal snapshots
 *
 * The order detail hands its items to a client component, and Prisma Decimals
 * can't cross that boundary (stage 20 manual test: "Only plain objects can be
 * passed to Client Components", from costSnapshot and taxRateSnapshot). These
 * tests check every Decimal of a line goes out as a number, and that an
 * unknown snapshot stays null instead of becoming 0.
 */

import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'bun:test';

import { serializeOrderDetail } from '@/features/sales/utils/serialize-order-detail';

type RawOrder = Parameters<typeof serializeOrderDetail>[0];

const d = (value: string) => new Prisma.Decimal(value);

function buildOrder(itemOverrides: Record<string, unknown>): RawOrder {
  return {
    subtotal: d('100'),
    discountTotal: d('0'),
    taxTotal: d('0'),
    shippingTotal: d('0'),
    surchargeTotal: d('0'),
    total: d('100'),
    paidTotal: d('100'),
    items: [
      {
        id: 'item-1',
        quantity: 1,
        unitPrice: d('100'),
        price: d('100'),
        lineSubtotal: d('100'),
        lineDiscount: d('0'),
        lineTax: d('0'),
        lineTotal: d('100'),
        refundItems: [],
        inventoryMovements: [],
        ...itemOverrides,
      },
    ],
    payments: [],
    refunds: [],
    events: [],
  } as unknown as RawOrder;
}

describe('serializeOrderDetail — item snapshots', () => {
  it('turns costSnapshot and taxRateSnapshot into numbers', () => {
    const [item] = serializeOrderDetail(
      buildOrder({ costSnapshot: d('62.50'), taxRateSnapshot: d('21.00') }),
    ).items;

    expect(item.costSnapshot).toBe(62.5);
    expect(item.taxRateSnapshot).toBe(21);
  });

  it('keeps a missing snapshot as null, not 0', () => {
    const [item] = serializeOrderDetail(
      buildOrder({ costSnapshot: null, taxRateSnapshot: null }),
    ).items;

    expect(item.costSnapshot).toBeNull();
    expect(item.taxRateSnapshot).toBeNull();
  });

  it('leaves no Decimal object anywhere in a line', () => {
    const [item] = serializeOrderDetail(
      buildOrder({ costSnapshot: d('10'), taxRateSnapshot: d('10.5') }),
    ).items;

    for (const value of Object.values(item)) {
      expect(value instanceof Prisma.Decimal).toBe(false);
    }
  });
});
