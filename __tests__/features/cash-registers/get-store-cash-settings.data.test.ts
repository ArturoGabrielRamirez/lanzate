/**
 * getStoreCashSettingsData — release flag applied (spec §4.18)
 *
 * For a store outside CASH_REGISTERS_PREVIEW_STORE_IDS, the mode is always
 * DISABLED, whatever the stored row says — every cash path must see "Sin
 * cajas" while the flag is off. Defaults (no row) are also covered.
 */

import { CashRegisterMode, Prisma } from '@prisma/client';
import { describe, it, expect } from 'bun:test';

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag';
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data';

import type { Prisma as PrismaNS } from '@prisma/client';

function fakeDb(row: {
  mode: CashRegisterMode;
  closeTolerance: number;
  blindClose: boolean;
  largeExpenseThreshold: number | null;
} | null): PrismaNS.TransactionClient {
  return {
    storeCashSettings: {
      findUnique: async () =>
        row && {
          mode: row.mode,
          closeTolerance: new Prisma.Decimal(row.closeTolerance),
          blindClose: row.blindClose,
          largeExpenseThreshold:
            row.largeExpenseThreshold === null ? null : new Prisma.Decimal(row.largeExpenseThreshold),
        },
    },
  } as unknown as PrismaNS.TransactionClient;
}

const STORE_OUTSIDE_FLAG = 'some-real-store-id';
const STORE_IN_PREVIEW = PREVIEW_STORE_ID_FOR_TESTS;

describe('getStoreCashSettingsData — flag off', () => {
  it('returns DISABLED for a store outside the preview list even when the row says OPTIONAL', async () => {
    const db = fakeDb({
      mode: CashRegisterMode.OPTIONAL,
      closeTolerance: 500,
      blindClose: false,
      largeExpenseThreshold: 10_000,
    });

    const settings = await getStoreCashSettingsData(db, STORE_OUTSIDE_FLAG);

    expect(settings.mode).toBe(CashRegisterMode.DISABLED);
    // The rest of the row is still read as-is — only the mode is overridden.
    expect(settings.closeTolerance).toBe(500);
    expect(settings.blindClose).toBe(false);
    expect(settings.largeExpenseThreshold).toBe(10_000);
  });

  it('returns DISABLED for a store outside the preview list with no settings row (defaults)', async () => {
    const db = fakeDb(null);

    const settings = await getStoreCashSettingsData(db, STORE_OUTSIDE_FLAG);

    expect(settings).toEqual({
      mode: CashRegisterMode.DISABLED,
      closeTolerance: 0,
      blindClose: true,
      largeExpenseThreshold: null,
    });
  });
});

describe('getStoreCashSettingsData — flag on (preview store)', () => {
  it('returns the stored mode for a store in CASH_REGISTERS_PREVIEW_STORE_IDS', async () => {
    const db = fakeDb({
      mode: CashRegisterMode.OPTIONAL,
      closeTolerance: 500,
      blindClose: false,
      largeExpenseThreshold: null,
    });

    const settings = await getStoreCashSettingsData(db, STORE_IN_PREVIEW);

    expect(settings.mode).toBe(CashRegisterMode.OPTIONAL);
  });

  it('defaults to DISABLED for a preview store with no settings row', async () => {
    const db = fakeDb(null);

    const settings = await getStoreCashSettingsData(db, STORE_IN_PREVIEW);

    expect(settings.mode).toBe(CashRegisterMode.DISABLED);
  });
});
