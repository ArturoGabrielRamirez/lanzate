/**
 * Delete Store Service
 *
 * Business logic for closing (soft-deleting) a store with ownership verification.
 * - Verifies the store exists and the user owns it.
 * - Blocks closing an already-closed store.
 * - Blocks closing while the store has open orders (QUOTE/OPEN) at any branch.
 * - Blocks closing while the owner's account has a pending (not cancelled)
 *   deletion request — closing is terminal, so doing it mid-grace-period
 *   would strand the store closed even if the owner cancels the account
 *   deletion afterwards. See docs/account-store-branch-lifecycle.md §2.2.
 * - Soft-closes the store: deletedAt, isEnabled=false, storefrontEnabled=false.
 * - Archives (soft-deletes) all of the store's still-active branches, same
 *   as this file's force-close counterpart — without this, Branch rows keep
 *   reading as "active" (deletedAt=null) for a dead store, which is exactly
 *   what let the AI assistant read/write against a closed store (see
 *   docs/account-store-branch-lifecycle.md §2.2). No stock resolution
 *   (transfer/discard) runs first, unlike the single-branch archival flow —
 *   there's nowhere left to transfer to once the whole store is closing.
 * - Deactivates active StoreEmployee rows and cancels pending StoreInvitations
 *   for the store, same as this file's force-close counterpart — a closed
 *   store shouldn't keep "employing" people or have invites someone could
 *   still accept into it.
 * - Disconnects the store's MercadoPago marketplace connection, if any, same
 *   as this file's force-close counterpart — without this, a manually
 *   closed store (still the common case: an active owner closing their own
 *   store, not an abandoned account) kept its real OAuth tokens CONNECTED
 *   forever: findConnectionsDueForRefreshData kept refreshing them daily,
 *   and findStoreByMpSellerUserIdData let an incoming payment webhook
 *   resolve and actually USE those tokens against a store nobody —
 *   including the owner — can reach anymore (docs/account-store-branch-lifecycle.md
 *   §7, #15/#46). Run after the transaction, fire-and-forget: it's a pure
 *   DB update (no MercadoPago API call — their SDK has no revoke endpoint),
 *   so a failure here shouldn't roll back or block the store closure itself.
 *
 * Unlike the old hard-delete, nothing is physically removed — Products, Orders,
 * Branches, and Payments keep a valid storeId for billing/reporting/legal
 * retention, they just stop reading as "active". Store media (logo/cover) is
 * left untouched too, even though the store is no longer directly
 * resolvable by anyone (not even read-only for the owner, see §2.2) —
 * stripping the files would just destroy data with no corresponding benefit.
 *
 * @param storeId - The ID of the store to close
 * @param userId - The ID of the user requesting closure
 * @throws Error if store not found, user is not the owner, already closed,
 *         or the store has open orders
 *
 * @example
 * await deleteStoreService('store-id-123', 'user-id-456');
 */

import { cancelPendingStoreInvitationsByStoreData } from '@/features/employees/data/cancel-store-invitations.data';
import { deactivateStoreEmployeesByStoreData } from '@/features/employees/data/deactivate-store-employees.data';
import { disconnectMercadoPagoService } from '@/features/marketplace/services/disconnect-mercadopago.service';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { archiveStoreBranchesData } from '@/features/stores/data/archive-store-branches.data';
import { deleteStoreData } from '@/features/stores/data/delete-store.data';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { hasOpenOrdersAtStoreData } from '@/features/stores/data/has-open-orders-at-store.data';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { prisma } from '@/lib/prisma';

export async function deleteStoreService(
  storeId: string,
  userId: string
): Promise<{ subdomain: string }> {
  // Verify store exists and user is the owner
  const store = await getOwnedStoreByIdData(storeId, userId);

  if (!store) {
    throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  }

  // Everything from here on reads and writes within the same transaction —
  // re-checking the invariants against tx-scoped reads closes the TOCTOU
  // window a separate pre-transaction read would leave open.
  await prisma.$transaction(async (tx) => {
    const current = await tx.store.findUnique({ where: { id: storeId }, select: { deletedAt: true } });
    if (!current) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    if (current.deletedAt) throw new Error(STORE_ERROR_MESSAGES.ALREADY_CLOSED);

    if (await hasOpenOrdersAtStoreData(storeId, tx)) {
      throw new Error(STORE_ERROR_MESSAGES.HAS_OPEN_ORDERS);
    }

    if (await isStoreOwnerPendingDeletionData(storeId, userId, tx)) {
      throw new Error(STORE_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    await deleteStoreData(storeId, tx);
    await archiveStoreBranchesData(storeId, tx);
    await deactivateStoreEmployeesByStoreData(storeId, tx);
    await cancelPendingStoreInvitationsByStoreData(storeId, tx);
  });

  await disconnectMercadoPagoService(storeId).catch((e) =>
    console.error('[deleteStoreService] MercadoPago disconnect error:', e)
  );

  return { subdomain: store.subdomain };
}
