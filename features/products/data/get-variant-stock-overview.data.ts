import type { VariantStockOverview } from '@/features/products/types/inventory.types';
import { liveReservationWhere } from '@/features/sales/utils/active-reservation';
import { prisma } from '@/lib/prisma';

/**
 * Get Variant Stock Overview Data
 *
 * What "Ajustar stock" shows for a variant: every active branch of the store
 * (main first), the variant's stock there (null = no row yet) and the units
 * held by active storefront reservations — the floor the new stock can't go
 * under. Null when the variant doesn't exist, was deleted or isn't of `storeId`.
 */
export async function getVariantStockOverviewData(
  variantId: string,
  storeId: string
): Promise<VariantStockOverview | null> {
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, deletedAt: null, product: { storeId } },
    select: {
      id: true,
      trackInventory: true,
      product: { select: { trackInventory: true, tracksExpiry: true } },
      inventory: { select: { branchId: true, quantity: true } },
    },
  });

  if (!variant) return null;

  const [branches, reservations] = await Promise.all([
    prisma.branch.findMany({
      where: { storeId, deletedAt: null },
      select: { id: true, name: true, isMain: true },
      orderBy: [{ isMain: 'desc' }, { name: 'asc' }],
    }),
    prisma.inventoryReservation.groupBy({
      by: ['branchId'],
      where: { variantId, ...liveReservationWhere() },
      _sum: { quantity: true },
    }),
  ]);

  const quantityByBranch = new Map(variant.inventory.map((inv) => [inv.branchId, inv.quantity]));
  const reservedByBranch = new Map(reservations.map((r) => [r.branchId, r._sum.quantity ?? 0]));

  return {
    variantId: variant.id,
    tracksExpiry: variant.product.tracksExpiry,
    trackInventory: variant.product.trackInventory && variant.trackInventory,
    branches: branches.map((branch) => ({
      branchId: branch.id,
      branchName: branch.name,
      isMain: branch.isMain,
      quantity: quantityByBranch.get(branch.id) ?? null,
      reserved: reservedByBranch.get(branch.id) ?? 0,
    })),
  };
}
