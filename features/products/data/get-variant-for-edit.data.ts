/**
 * Get Variant For Edit Data Function
 *
 * Fetches a single product variant with its attribute values (to build
 * the combination label) for populating the edit form.
 */

import type { VariantForEdit } from '@/features/products/types/edit-variant-form.types';
import { prisma } from '@/lib/prisma';

export async function getVariantForEditData(variantId: string): Promise<VariantForEdit | null> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: {
      attributeValues: {
        include: {
          attributeValue: {
            include: {
              attribute: true,
            },
          },
        },
      },
    },
  });

  if (!variant) return null;

  // Build display label from attribute values (e.g. "Rojo / Grande")
  const attributeCombination = variant.attributeValues
    .map((av) => av.attributeValue.value)
    .join(' / ');

  return {
    id: variant.id,
    sku: variant.sku,
    price: variant.price.toNumber(),
    promotionalPrice: variant.promotionalPrice?.toNumber() ?? null,
    cost: variant.cost?.toNumber() ?? null,
    barcode: variant.barcode,
    attributeCombination,
  };
}
