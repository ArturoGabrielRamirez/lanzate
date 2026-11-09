/**
 * Update Product Expiry Alert Days Data Function
 *
 * Sets Product.expiryAlertDaysOverride (null = use the default threshold).
 * The where clause includes storeId so a product from another store never matches.
 */

import { prisma } from '@/features/core';
import type { UpdateProductExpiryAlertDaysDataInput } from '@/features/product-expiry/types';

export async function updateProductExpiryAlertDaysData(
  input: UpdateProductExpiryAlertDaysDataInput,
): Promise<void> {
  await prisma.product.update({
    where: { id: input.productId, storeId: input.storeId, deletedAt: null },
    data: { expiryAlertDaysOverride: input.days },
  });
}
