/**
 * buildOrderSummary
 *
 * Props of the DetailSummaryCard of the order detail page: strip, title, customer, badges,
 * facts (date, branch, items) and the total.
 */

import { describe, expect, it } from 'bun:test';

import type { DetailMetaItem } from '@/features/global/types/detail-summary-card.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { formatSummaryDate } from '@/features/global/utils/format-summary-date';
import { splitCurrencyDecimals } from '@/features/global/utils/split-currency-decimals';
import type { Order } from '@/features/sales/types/order-detail.types';
import { buildOrderSummary } from '@/features/sales/utils/build-order-summary';

/** A translator that returns the key (and the values), so the tests do not depend on the copy. */
const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}:${JSON.stringify(values)}` : key;

function makeOrder(overrides: Partial<Record<string, unknown>> = {}): Order {
  return {
    saleNumber: 14,
    customerName: 'Test user anónimo',
    placedAt: '2026-11-26T12:08:00.000Z',
    createdAt: '2026-11-20T12:00:00.000Z',
    branch: { name: 'Sucursal Lo de Mauri' },
    channel: 'POS',
    lifecycleStatus: 'OPEN',
    paymentStatus: 'UNPAID',
    total: 4100,
    currency: 'ARS',
    items: [{ quantity: 2 }, { quantity: 2 }, { quantity: 3 }],
    ...overrides,
  } as unknown as Order;
}

const visibleMeta = (meta: unknown[] | undefined) =>
  (meta ?? []).filter((m): m is DetailMetaItem => Boolean(m) && !(m as DetailMetaItem).hidden);

describe('buildOrderSummary', () => {
  it('fills the strip, the title and the customer', () => {
    const summary = buildOrderSummary(makeOrder(), false, t);
    expect(summary.tag).toBe('detail.summary.tag');
    expect(summary.rev).toBe(formatSummaryDate('2026-11-26T12:08:00.000Z'));
    expect(summary.title).toBe('detail.summary.orderTitle');
    expect(summary.titleAccent).toBe('#14');
    expect(summary.subtitle).toBe('Test user anónimo');
    expect(summary.chip).toBe('detail.summary.customerChip');
  });

  it('uses the unknown-customer text when the order has no customer name', () => {
    const summary = buildOrderSummary(makeOrder({ customerName: null }), false, t);
    expect(summary.subtitle).toBe('cardRow.unknownCustomer');
  });

  it('shows the order status, the payment status and the channel as badges', () => {
    const summary = buildOrderSummary(makeOrder(), false, t);
    expect(summary.badges).toEqual([
      { label: 'lifecycleStatus.OPEN', variant: 'info' },
      { label: 'paymentStatus.UNPAID', variant: 'info' },
      { label: 'channel.POS', variant: 'outline' },
    ]);
  });

  it('adds the reservation badge only with an active reservation', () => {
    const withReservation = buildOrderSummary(makeOrder(), true, t);
    expect(withReservation.badges?.at(-1)).toEqual({
      label: 'detail.summary.reservationActive',
      variant: 'primary',
    });
    expect(buildOrderSummary(makeOrder(), false, t).badges).toHaveLength(3);
  });

  it('falls back to createdAt when the order has no placedAt', () => {
    const summary = buildOrderSummary(makeOrder({ placedAt: null }), false, t);
    expect(summary.rev).toBe(formatSummaryDate('2026-11-20T12:00:00.000Z'));
  });

  it('shows the branch only when the order has one', () => {
    const withBranch = visibleMeta(buildOrderSummary(makeOrder(), false, t).meta).map((m) => m.value);
    expect(withBranch).toContain('Sucursal Lo de Mauri');

    const without = visibleMeta(buildOrderSummary(makeOrder({ branch: null }), false, t).meta).map((m) => m.value);
    expect(without).not.toContain('Sucursal Lo de Mauri');
    expect(without).toHaveLength(2);
  });

  it('counts the distinct products and the units', () => {
    const values = visibleMeta(buildOrderSummary(makeOrder(), false, t).meta).map((m) => m.value);
    expect(values).toContain('detail.summary.productsAndUnits:{"products":3,"units":7}');
  });

  it('shows the total with the decimals as the suffix', () => {
    const [total] = buildOrderSummary(makeOrder(), false, t).figures ?? [];
    const { main, decimals } = splitCurrencyDecimals(formatCurrency(4100, 'es-AR', 'ARS'));
    expect(total.label).toBe('detail.summary.total');
    expect(total.value).toBe(main);
    expect(total.suffix).toBe(decimals);
    expect(decimals).toBe(',00');
  });

  it('uses the currency of the order', () => {
    const [total] = buildOrderSummary(makeOrder({ currency: 'USD' }), false, t).figures ?? [];
    expect(String(total.value)).toContain('US$');
  });
});
