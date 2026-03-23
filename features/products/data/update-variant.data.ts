/**
 * Update Variant Data Function
 *
 * Targeted update for a single product variant: updates scalar fields only
 * (pricing, SKU, barcode). Does NOT touch attribute values or inventory.
 */

import type { UpdateVariantInput } from '@/features/products/types/edit-variant-form.types';
import { prisma } from '@/lib/prisma';

export async function updateVariantData(
  variantId: string,
  input: UpdateVariantInput
): Promise<void> {
  await prisma.productVariant.update({
    where: { id: variantId },
    data: {
      sku: input.sku,
      price: input.price,
      promotionalPrice: input.promotionalPrice,
      cost: input.cost,
      barcode: input.barcode,
    },
  });
}
