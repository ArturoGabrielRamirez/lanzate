/**
 * Get Variant Store ID Data Function
 *
 * Minimal lookup used by variant-mutation actions to resolve which store a
 * variant belongs to before running a store-access check — mirrors
 * get-product-store-id.data.ts for variants instead of products.
 */
import { prisma } from '@/lib/prisma';

export async function getVariantStoreIdData(variantId: string): Promise<string | null> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { product: { select: { storeId: true } } },
  });

  return variant?.product.storeId ?? null;
}
