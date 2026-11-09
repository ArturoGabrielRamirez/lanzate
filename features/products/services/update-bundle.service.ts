import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants';
import { updateBundleData } from '@/features/products/data';
import type { UpdateBundleInput } from '@/features/products/types';
import { prisma } from '@/lib/prisma';

/**
 * Business logic for bundle updates
 * - Validates the bundle belongs to storeId
 * - Validates product/variant references
 * - Updates bundle and replaces items
 *
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized. Previously checked `bundle.store.ownerId !== userId`
 * against `authUser.id` (the Supabase UUID, never equal to a `User.id`
 * cuid) — that comparison always failed, so this action never worked for
 * anyone, owner included (docs/account-store-branch-lifecycle.md §7,
 * hallazgo B/E).
 */
export async function updateBundleService(
  input: UpdateBundleInput,
  storeId: string
) {
  // Verify bundle exists and belongs to storeId
  const bundle = await prisma.productBundle.findUnique({
    where: { id: input.id },
  });

  if (!bundle) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_NOT_FOUND);
  }

  if (bundle.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_NOT_FOUND);
  }

  // Validate all products exist and belong to the store
  const productIds = input.items.map((item) => item.productId);
  const products = await prisma.product.findMany({
    where: {
      id: { in: productIds },
      storeId: bundle.storeId,
      deletedAt: null,
    },
    include: {
      variants: true,
    },
  });

  if (products.length !== productIds.length) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_PRODUCT_NOT_FOUND);
  }

  // Validate variants (if specified) belong to their products
  for (const item of input.items) {
    if (item.variantId) {
      const product = products.find((p) => p.id === item.productId);
      const variantExists = product?.variants.some((v) => v.id === item.variantId);

      if (!variantExists) {
        throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_VARIANT_INVALID);
      }
    }
  }

  // Update bundle
  return await updateBundleData(input);
}
