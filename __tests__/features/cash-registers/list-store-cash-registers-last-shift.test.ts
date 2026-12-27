/**
 * listStoreCashRegistersData: the last opening of each register
 *
 * One `cashShift.groupBy` for every register of the store (open or closed shifts); a register that
 * never had a shift gets `null`. The real MAX is Prisma's job and is covered against a throwaway
 * database in list-store-cash-registers-last-shift.dbtest.ts; here, the wiring and the mapping.
 */

import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

const settings = { mode: 'OPTIONAL', closeTolerance: 0, blindClose: false, largeExpenseThreshold: null };

function registerRow(id: string) {
  return {
    id,
    name: id,
    branchId: 'branch-1',
    branch: { name: 'Centro' },
    lastClosedCash: new Prisma.Decimal(0),
    createdAt: new Date('2026-01-01T12:00:00Z'),
    shifts: [],
  };
}

const groupBy = mock(async (args: unknown) => {
  void args;
  return [{ registerId: 'with-shifts', _max: { openedAt: new Date('2026-11-28T22:30:00Z') } }];
});

mock.module('@/features/cash-registers/data/get-store-cash-settings.data', () => ({ getStoreCashSettingsData: async () => settings }));
mock.module('@/lib/prisma', () => ({
  prisma: {
    store: { findUnique: async () => ({ ownerId: 'owner-1' }) },
    subscription: { findUnique: async () => ({ accountType: 'PRO' }) },
    cashRegister: { findMany: async () => [registerRow('without-shifts'), registerRow('with-shifts')] },
    cashSupplierPayment: { findMany: async () => [] },
    cashShift: { groupBy },
  },
}));

const { listStoreCashRegistersData } = await import('@/features/cash-registers/data/list-store-cash-registers.data');

beforeEach(() => groupBy.mockClear());

describe('listStoreCashRegistersData lastShiftOpenedAt', () => {
  it('is null for a register without shifts and the latest opening for one with shifts', async () => {
    const rows = await listStoreCashRegistersData('store-1', true);
    const byId = new Map(rows.map((row) => [row.id, row.lastShiftOpenedAt]));

    expect(byId.get('without-shifts')).toBeNull();
    expect(byId.get('with-shifts')).toEqual(new Date('2026-11-28T22:30:00Z'));
  });

  it('reads them with one groupBy over all the registers', async () => {
    await listStoreCashRegistersData('store-1', true);

    expect(groupBy).toHaveBeenCalledTimes(1);
    expect(groupBy.mock.calls[0][0]).toEqual({
      by: ['registerId'],
      where: { registerId: { in: ['without-shifts', 'with-shifts'] } },
      _max: { openedAt: true },
    });
  });
});
