import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { deleteBundleData } from '@/features/products/data/delete-bundle.data';
import { prisma } from '@/lib/prisma';

/**
 * Business logic for bundle deletion
 * - Validates the bundle belongs to storeId
 * - Deletes bundle
 *
 * Store access (owner or employee with can_update_products) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized. Previously checked `bundle.store.ownerId !== userId`
 * against `authUser.id` (the Supabase UUID, never equal to a `User.id`
 * cuid) — that comparison always failed, so this action never worked for
 * anyone, owner included (docs/account-store-branch-lifecycle.md §7,
 * hallazgo B/E).
 */
export async function deleteBundleService(bundleId: string, storeId: string) {
  // Verify bundle exists and belongs to storeId
  const bundle = await prisma.productBundle.findUnique({
    where: { id: bundleId },
  });

  if (!bundle) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_NOT_FOUND);
  }

  if (bundle.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_NOT_FOUND);
  }

  // Delete bundle (cascade deletes items)
  return await deleteBundleData(bundleId);
}
