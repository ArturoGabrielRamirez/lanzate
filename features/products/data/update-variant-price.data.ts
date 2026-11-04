/**
 * Update Variant Price Data Function
 *
 * Changes only the price of a variant. Only reads/writes the database: the permission and the
 * validation are done by the action.
 */

import { prisma } from '@/lib/prisma';

export async function updateVariantPriceData(variantId: string, price: number): Promise<void> {
  await prisma.productVariant.update({
    where: { id: variantId },
    data: { price },
  });
}
