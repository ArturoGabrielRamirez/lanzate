/**
 * buildFulfillmentTimeRows
 *
 * The time rows of a fulfillment card: a completed pickup says when it was picked up (so the card
 * is not a single row), a delivery says when it was dispatched and when it arrived.
 */

import { describe, expect, it } from 'bun:test';

import type { Order } from '@/features/sales/types/order-detail.types';
import { buildFulfillmentTimeRows } from '@/features/sales/utils/build-fulfillment-time-rows';

const t = (key: string) => key;

const fulfillment = (overrides: Record<string, unknown>) =>
  ({
    type: 'PICKUP',
    startedAt: null,
    completedAt: null,
    ...overrides,
  }) as unknown as Order['fulfillments'][number];

const at = new Date(2026, 10, 25, 23, 21);
const formatted = at.toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });

describe('buildFulfillmentTimeRows', () => {
  it('a completed pickup says when it was picked up', () => {
    expect(buildFulfillmentTimeRows(fulfillment({ completedAt: at }), t)).toEqual([
      { key: 'completedAt', label: 'detail.pickedUpAt', value: formatted },
    ]);
  });

  it('a pickup that is not done yet has no time row', () => {
    expect(buildFulfillmentTimeRows(fulfillment({}), t)).toEqual([]);
  });

  it('a delivery says when it was dispatched and when it was delivered', () => {
    const rows = buildFulfillmentTimeRows(fulfillment({ type: 'DELIVERY', startedAt: at, completedAt: at }), t);
    expect(rows.map((r) => [r.key, r.label])).toEqual([
      ['startedAt', 'detail.dispatchedAt'],
      ['completedAt', 'detail.deliveredAt'],
    ]);
  });

  it('a dispatched delivery that has not arrived has only the dispatch row', () => {
    const rows = buildFulfillmentTimeRows(fulfillment({ type: 'DELIVERY', startedAt: at }), t);
    expect(rows.map((r) => r.key)).toEqual(['startedAt']);
  });

  it('accepts ISO strings (the fulfillment crosses to a client component)', () => {
    const rows = buildFulfillmentTimeRows(fulfillment({ completedAt: at.toISOString() }), t);
    expect(rows[0].value).toBe(formatted);
  });

  it('a digital fulfillment has no time rows', () => {
    expect(buildFulfillmentTimeRows(fulfillment({ type: 'DIGITAL', completedAt: at }), t)).toEqual([]);
  });
});
