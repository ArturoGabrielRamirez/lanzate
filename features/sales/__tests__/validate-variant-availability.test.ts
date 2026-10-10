/**
 * Regression tests for validateVariantAvailabilityData and
 * isVariantInventoryTracked — docs/inventory-availability.md, hallazgo 5
 * (unifying the three independent "trackInventory=false => unlimited"
 * checks into one shared helper, and removing the redundant trackInventory
 * check that validateVariantAvailabilityData used to do before delegating
 * to validateAvailableStockData, which already resolves trackInventory
 * internally).
 *
 * Uses a minimal in-memory fake of the Prisma transaction client (same
 * pattern as restock-order-inventory.test.ts) instead of mocking
 * @/lib/prisma, since both functions under test receive `tx` directly.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaTransactionClient } from '@/features/global/types';
import { isVariantInventoryTracked } from '@/features/storefront/orders/data/get-available-quantity.data';
import { validateVariantAvailabilityData } from '@/features/sales/data/validate-variant-availability.data';

interface Variant {
  trackInventory: boolean;
}

function createFakeTx(variants: Map<string, Variant>, inventoryQty = new Map<string, number>()) {
  const tx = {
    productVariant: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const variant = variants.get(where.id);
        if (!variant) return null;
        return { id: where.id, product: { trackInventory: variant.trackInventory } };
      },
    },
    variantInventory: {
      findUnique: async ({ where }: { where: { variantId_branchId: { variantId: string; branchId: string } } }) => {
        const key = `${where.variantId_branchId.variantId}_${where.variantId_branchId.branchId}`;
        const quantity = inventoryQty.get(key);
        return quantity === undefined ? null : { quantity };
      },
    },
    $executeRaw: vi.fn(async () => 1),
    $queryRaw: async () => [{ reserved: 0 }],
  };

  return tx as unknown as PrismaTransactionClient & { $executeRaw: ReturnType<typeof vi.fn> };
}

describe('isVariantInventoryTracked', () => {
  it('returns true when the product tracks inventory', async () => {
    const tx = createFakeTx(new Map([['v1', { trackInventory: true }]]));

    await expect(isVariantInventoryTracked('v1', tx)).resolves.toBe(true);
  });

  it('returns false when the product does not track inventory', async () => {
    const tx = createFakeTx(new Map([['v1', { trackInventory: false }]]));

    await expect(isVariantInventoryTracked('v1', tx)).resolves.toBe(false);
  });

  it('returns false when the variant does not exist', async () => {
    const tx = createFakeTx(new Map());

    await expect(isVariantInventoryTracked('missing', tx)).resolves.toBe(false);
  });
});

describe('validateVariantAvailabilityData — trackInventory=false (hallazgo 5)', () => {
  let tx: PrismaTransactionClient;

  beforeEach(() => {
    tx = createFakeTx(new Map([['v1', { trackInventory: false }]]));
  });

  it('does not throw for a realistic requested quantity', async () => {
    await expect(
      validateVariantAvailabilityData('v1', 5, 'branch-1', tx)
    ).resolves.toBeUndefined();
  });

  it('does not throw even for a large requested quantity (unlimited stock)', async () => {
    await expect(
      validateVariantAvailabilityData('v1', 500, 'branch-1', tx)
    ).resolves.toBeUndefined();
  });
});

describe('validateVariantAvailabilityData — trackInventory=true', () => {
  it('throws Insufficient stock when requested exceeds available', async () => {
    const tx = createFakeTx(
      new Map([['v1', { trackInventory: true }]]),
      new Map([['v1_branch-1', 3]])
    );

    await expect(
      validateVariantAvailabilityData('v1', 10, 'branch-1', tx)
    ).rejects.toThrow(/Insufficient stock/);
  });

  it('does not throw when requested is within available stock', async () => {
    const tx = createFakeTx(
      new Map([['v1', { trackInventory: true }]]),
      new Map([['v1_branch-1', 10]])
    );

    await expect(
      validateVariantAvailabilityData('v1', 3, 'branch-1', tx)
    ).resolves.toBeUndefined();
  });

  // Hallazgo 6 (docs/inventory-availability.md): this write path (seña →
  // InventoryReservation) must keep taking the FOR UPDATE row-lock — only
  // the read-only UI path (getAvailableQuantityData) was changed to skip it.
  it('still takes the FOR UPDATE row-lock before reserving stock', async () => {
    const tx = createFakeTx(
      new Map([['v1', { trackInventory: true }]]),
      new Map([['v1_branch-1', 10]])
    );

    await validateVariantAvailabilityData('v1', 3, 'branch-1', tx);

    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('throws Variant not found when the variant does not exist and quantity > 0', async () => {
    const tx = createFakeTx(new Map());

    await expect(
      validateVariantAvailabilityData('missing', 1, 'branch-1', tx)
    ).rejects.toThrow(/Variant not found/);
  });
});
