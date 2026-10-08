/**
 * Create Product Service
 *
 * Business logic for creating a complete product with variants, attributes,
 * images, digital product data, and initial inventory.
 *
 * Responsibilities:
 * - Validates attribute limits per subscription tier (FREE: 5, PRO: 50, ENTERPRISE: unlimited)
 * - Creates product with all related data in a transaction
 * - Handles digital product creation when is_digital flag is set
 * - Orchestrates product with variants, images, and inventory
 *
 * Store access (owner or employee with can_create_products) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized.
 *
 * @param input - Full product creation input
 * @param ownerId - The store OWNER's id — used to resolve the subscription
 *   plan, never the acting employee's own (unrelated) subscription. Mirrors
 *   createBranchService's `ownerId` param for the same reason: an employee
 *   without a personal subscription must not make the store's own plan
 *   evaluate as FREE (docs/account-store-branch-lifecycle.md §7, hallazgo B).
 * @returns The created product with all relations
 * @throws Error if attribute limit exceeded for account type
 */

import { AccountType } from '@prisma/client';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { createFullProductData } from '@/features/products/data';
import type {
  CreateFullProductInput,
  ProductWithAllRelations,
} from '@/features/products/types/product.types';
import { countStoreProductsData } from '@/features/stores/data';
import { hasExceededAttributeLimit, hasReachedProductsPerStoreLimit } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

export async function createProductService(
  input: CreateFullProductInput,
  ownerId: string
): Promise<ProductWithAllRelations> {
  // Get the store owner's subscription to determine account type
  const subscription = await getUserSubscriptionData(ownerId);
  const accountType = subscription?.accountType ?? AccountType.FREE;

  const currentProductCount = await countStoreProductsData(input.storeId);

  if (hasReachedProductsPerStoreLimit(accountType, currentProductCount)) {
    const errorKey =
      accountType === AccountType.FREE
        ? PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_FREE
        : accountType === AccountType.PRO
          ? PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_PRO
          : PRODUCT_ERROR_MESSAGES.PRODUCT_LIMIT_EXCEEDED;

    throw new Error(errorKey);
  }

  // Validate attribute limits
  const attributeCount = input.attributes?.length ?? 0;
  if (hasExceededAttributeLimit(accountType, attributeCount)) {
    const errorKey = accountType === AccountType.FREE
      ? PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_FREE
      : accountType === AccountType.PRO
        ? PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_PRO
        : PRODUCT_ERROR_MESSAGES.ATTRIBUTE_LIMIT_EXCEEDED;
    throw new Error(errorKey);
  }

  // Create product with all related data via data layer
  return await createFullProductData(input);
}
