/**
 * Get Store Bundles For Select Data Function
 *
 * Returns active bundles with their price and computed individual total
 * for display in the sale event form bundle summary.
 */

import { prisma } from '@/features/core';
import type { BundleSelectItem } from '@/features/sale-events/types';

export async function getStoreBundlesForSelectData(
  storeId: string,
): Promise<BundleSelectItem[]> {
  const bundles = await prisma.productBundle.findMany({
    where: { storeId, isActive: true },
    select: {
      id: true,
      name: true,
      price: true,
      items: {
        select: {
          quantity: true,
          variant: { select: { price: true } },
          product: {
            select: {
              variants: { where: { deletedAt: null }, select: { price: true }, orderBy: { price: 'asc' }, take: 1 },
            },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  });

  return bundles.map((b) => {
    const lineAmounts = b.items.map((item) => {
      const unitPrice = item.variant?.price
        ? Number(item.variant.price)
        : item.product.variants[0]?.price
        ? Number(item.product.variants[0].price)
        : 0;
      return unitPrice * item.quantity;
    });
    const allPriced = lineAmounts.length > 0 && lineAmounts.every((p) => p > 0);
    const individualTotal = allPriced
      ? lineAmounts.reduce((sum, p) => sum + p, 0)
      : undefined;

    return {
      id: b.id,
      name: b.name,
      price: Number(b.price),
      individualTotal,
    };
  });
}
