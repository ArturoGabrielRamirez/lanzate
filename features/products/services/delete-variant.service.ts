import { Prisma } from '@prisma/client';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { convertToSimpleProductData } from '@/features/products/data/convert-to-simple-product.data';
import { deleteVariantData } from '@/features/products/data/delete-variant.data';
import type { DeleteVariantResult } from '@/features/products/types';
import { prisma } from '@/lib/prisma';

function isForeignKeyViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003';
}

/**
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 */
export async function deleteVariantService(
  variantId: string,
  storeId: string,
): Promise<DeleteVariantResult> {
  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, product: { storeId } },
    select: { id: true, product: { select: { id: true, _count: { select: { variants: true } } } } },
  });

  if (!variant) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  if (variant.product._count.variants === 1) {
    await convertToSimpleProductData(variant.product.id);
    return { convertedToSimple: true };
  }

  // OrderItem.variant is onDelete: Restrict, so variants with order history
  // raise P2003 instead of silently deleting past order lines.
  try {
    await deleteVariantData(variantId);
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_IN_ORDER);
    }
    throw error;
  }
  return { convertedToSimple: false };
}
