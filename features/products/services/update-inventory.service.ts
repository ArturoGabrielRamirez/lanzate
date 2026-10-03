import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { updateInventoryData } from '@/features/products/data/update-inventory.data';
import type { UpdateInventoryInput } from '@/features/products/types/product.types';
import { prisma } from '@/lib/prisma';

/**
 * Business logic for inventory updates
 * - Verifies the branch belongs to the same store as the variant (the
 *   caller resolves storeId from the variant and passes it here — see
 *   update-inventory.action.ts). Without this, two variant/branch rows
 *   whose stores happen to share the same owner but are different stores
 *   could be paired together; it's not enough to check each belongs to
 *   *some* store the actor is allowed in, they must belong to the SAME one
 *   (docs/account-store-branch-lifecycle.md §7, hallazgo B).
 * - Updates or creates inventory record
 *
 * Store access (owner or employee with can_manage_stock) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized.
 */
export async function updateInventoryService(
  input: UpdateInventoryInput,
  storeId: string
) {
  const branch = await prisma.branch.findUnique({
    where: { id: input.branchId, deletedAt: null },
    select: { storeId: true },
  });

  if (!branch) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  if (branch.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  // Update or create inventory record
  return await updateInventoryData(input);
}
