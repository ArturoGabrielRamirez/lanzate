import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { archiveOrDeleteVariantData } from '@/features/products/data/archive-or-delete-variant.data';
import { convertToSimpleProductData } from '@/features/products/data/convert-to-simple-product.data';
import type { DeleteVariantResult } from '@/features/products/types';
import { prisma } from '@/lib/prisma';

/**
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForActionBySubdomain — this service
 * trusts storeId is already authorized.
 *
 * @param actorUserId - recorded on the stock adjustments an archive writes
 */
export async function deleteVariantService(
  variantId: string,
  storeId: string,
  actorUserId: string | null = null,
): Promise<DeleteVariantResult> {
  const variant = await prisma.productVariant.findFirst({
    // An archived variant, or one of a deleted product, is already gone
    where: { id: variantId, deletedAt: null, product: { storeId, deletedAt: null } },
    select: {
      id: true,
      product: { select: { id: true, _count: { select: { variants: { where: { deletedAt: null } } } } } },
    },
  });

  if (!variant) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  if (variant.product._count.variants === 1) {
    await convertToSimpleProductData(variant.product.id);
    return { convertedToSimple: true };
  }

  return prisma.$transaction(async (tx) => {
    const result = await archiveOrDeleteVariantData(tx, variantId, actorUserId);
    return { convertedToSimple: false, archived: result === 'archived' };
  });
}
