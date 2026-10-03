import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { convertToSimpleProductData } from '@/features/products/data/convert-to-simple-product.data';
import { deleteVariantData } from '@/features/products/data/delete-variant.data';
import type { DeleteVariantResult } from '@/features/products/types';
import { getStoreAccessContextData } from '@/features/stores/data';
import { prisma } from '@/lib/prisma';

export async function deleteVariantService(
  variantId: string,
  subdomain: string,
  userId: string,
): Promise<DeleteVariantResult> {
  const accessContext = await getStoreAccessContextData(subdomain.toLowerCase(), userId);

  if (!accessContext) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STORE_NOT_FOUND);
  }

  if (!accessContext.isOwner && !accessContext.permissions?.can_update_products) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DELETE_PERMISSION_DENIED);
  }

  const variant = await prisma.productVariant.findFirst({
    where: { id: variantId, product: { storeId: accessContext.store.id } },
    select: { id: true, product: { select: { id: true, _count: { select: { variants: true } } } } },
  });

  if (!variant) {
    throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
  }

  if (variant.product._count.variants === 1) {
    await convertToSimpleProductData(variant.product.id);
    return { convertedToSimple: true };
  }

  await deleteVariantData(variantId);
  return { convertedToSimple: false };
}
