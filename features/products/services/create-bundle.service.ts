import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { createBundleData } from '@/features/products/data/create-bundle.data';
import type { CreateBundleInput } from '@/features/products/types/product.types';
import { prisma } from '@/lib/prisma';


/**
 * Business logic for bundle creation
 * - Validates all products exist and belong to storeId
 * - Validates variants (if specified) belong to products
 * - Creates bundle with items
 *
 * Store access (owner or employee with can_create_products) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized. Previously resolved "the user's store" via
 * `prisma.store.findFirst({ where: { id: userId } })` — comparing
 * `Store.id` against a `User.id` cuid, which can never match — so bundle
 * creation never worked for anyone, owner included
 * (docs/account-store-branch-lifecycle.md §7, hallazgo E).
 */
export async function createBundleService(
  input: CreateBundleInput
) {
  const { storeId } = input;

  // Validate all products exist and belong to the store
  const productIds = input.items.map((item) => item.productId);
  const products = await prisma.product.findMany({
    where: {
      id: { in: productIds },
      storeId,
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

  // Create bundle
  return await createBundleData({
    storeId,
    name: input.name,
    description: input.description,
    price: input.price,
    isActive: input.isActive,
    items: input.items,
  });
}
