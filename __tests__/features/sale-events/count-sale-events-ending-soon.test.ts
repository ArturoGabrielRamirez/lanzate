/**
 * Campaigns ending soon (the banner of products/promotions)
 *
 * Covers:
 * - the shape of the Prisma `where`: the store, ACTIVE, already started, and an end date from `now`
 *   to `now` + 3 days (both ends included)
 * - the count function reads with that `where` and an injectable `now`
 */

import { describe, expect, it, mock } from 'bun:test';

const countCalls: Array<{ where: unknown }> = [];
mock.module('@/lib/prisma', () => ({
  prisma: {
    saleEvent: {
      count: async (args: { where: unknown }) => {
        countCalls.push(args);
        return 4;
      },
    },
  },
}));

const { buildSaleEventsEndingSoonWhere } = await import('@/features/sale-events/utils/build-sale-events-ending-soon-where');
const { countSaleEventsEndingSoonData } = await import('@/features/sale-events/data/count-sale-events-ending-soon.data');
const { SALE_EVENT_ENDING_SOON_DAYS } = await import('@/features/sale-events/constants/sale-event.constants');

const NOW = new Date('2026-11-29T12:00:00.000Z');
const THREE_DAYS_LATER = new Date('2026-12-02T12:00:00.000Z');

describe('buildSaleEventsEndingSoonWhere', () => {
  it('asks for the active campaigns of the store that already started and end within 3 days', () => {
    expect(buildSaleEventsEndingSoonWhere('store-1', NOW)).toEqual({
      storeId: 'store-1',
      status: 'ACTIVE',
      startAt: { lte: NOW },
      endAt: { gte: NOW, lte: THREE_DAYS_LATER },
    });
  });

  it('takes the 3 days from the constant', () => {
    expect(SALE_EVENT_ENDING_SOON_DAYS).toBe(3);
  });

  it('never asks for archived or paused campaigns', () => {
    const where = buildSaleEventsEndingSoonWhere('store-1', NOW);

    expect(where.status).toBe('ACTIVE');
  });
});

describe('countSaleEventsEndingSoonData', () => {
  it('counts with the where of the injected now', async () => {
    const count = await countSaleEventsEndingSoonData('store-1', NOW);

    expect(count).toBe(4);
    expect(countCalls.at(-1)?.where).toEqual(buildSaleEventsEndingSoonWhere('store-1', NOW));
  });

  it('uses the current time when none is given', async () => {
    const before = Date.now();
    await countSaleEventsEndingSoonData('store-1');

    const where = countCalls.at(-1)?.where as { endAt: { gte: Date } };
    expect(where.endAt.gte.getTime()).toBeGreaterThanOrEqual(before);
  });
});
