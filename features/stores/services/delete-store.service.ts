/**
 * Delete Store Service
 *
 * Business logic for closing (soft-deleting) a store with ownership verification.
 * - Verifies the store exists and the user owns it.
 * - Blocks closing an already-closed store.
 * - Blocks closing while the store has open orders (QUOTE/OPEN) at any branch.
 * - Blocks closing while the store has open cash shifts. Cash left in the
 *   registers and pending supplier payments do NOT block: they are returned
 *   for the caller to log (agent-os/specs/2026-11-10-cajas/spec.md §4.12, Q3).
 *   Plain reads behind the store's FOR UPDATE, and only for a store inside
 *   the cash-registers release flag — any other store has nothing to read,
 *   and gets back exactly what it did before cash registers.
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
 * - Returns any ProductBatch on hold (holdStatus: 'PENDING_CREDIT') or
 *   BatchAdjustment still PENDING, captured right before closing — purely
 *   for the caller to log, not to block on. Closing renames the store's
 *   subdomain, and that flow's actions resolve access by subdomain, so
 *   these become permanently unreachable the moment this function returns
 *   (docs/inventory-store-close.md hallazgo 1).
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

import { Prisma } from '@prisma/client';

import { getStoreCashLeftoversData } from '@/features/cash-registers/data/get-store-cash-leftovers.data';
import { hasOpenCashShiftsData } from '@/features/cash-registers/data/has-open-cash-shifts.data';
import type { StoreCashLeftovers } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { cancelPendingStoreInvitationsByStoreData } from '@/features/employees/data/cancel-store-invitations.data';
import { deactivateStoreEmployeesByStoreData } from '@/features/employees/data/deactivate-store-employees.data';
import { disconnectMercadoPagoService } from '@/features/marketplace/services/disconnect-mercadopago.service';
import { getUnresolvedBatchItemsByStoreData, type UnresolvedBatchItems } from '@/features/product-expiry/data/get-unresolved-batch-items-by-store.data';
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
): Promise<{ subdomain: string; name: string; unresolvedBatchItems: UnresolvedBatchItems } & Partial<StoreCashLeftovers>> {
  // Verify store exists and user is the owner
  const store = await getOwnedStoreByIdData(storeId, userId);

  if (!store) {
    throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
  }

  let unresolvedBatchItems: UnresolvedBatchItems = { pendingHoldBatchIds: [], pendingAdjustmentIds: [] };
  // Only read for a store inside the cash-registers release flag (cajas spec §4.18).
  const hasCashRegisters = isCashRegistersAvailable(storeId);
  let cashLeftovers: Partial<StoreCashLeftovers> = {};

  // Everything from here on reads and writes within the same transaction,
  // behind a row lock on the store itself (SELECT ... FOR UPDATE) — same
  // pattern used by createStoreService for the owning user row. Without
  // this lock, a plain tx-scoped read does NOT close the TOCTOU window
  // (Postgres' default READ COMMITTED never blocks a SELECT against an
  // uncommitted concurrent write): two closes of the same store racing
  // (double-click across tabs/devices, or a duplicate cron retry) could
  // both read deletedAt=null/no-open-orders/owner-not-pending before either
  // commits, both pass every guard below, and both proceed to close —
  // corrupting the subdomain suffix on the second write and, worse, letting
  // an order created in that same window slip past HAS_OPEN_ORDERS into a
  // store that's about to become permanently unreachable (see
  // docs/store-delete.md §Hallazgos #57).
  await prisma.$transaction(async (tx) => {
    // The pooler ignores the connection-level lock_timeout of lib/prisma.ts (it reads 0), so this
    // transaction sets its own (cajas spec §4.0).
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "stores" WHERE "id" = ${storeId} FOR UPDATE`);

    const current = await tx.store.findUnique({ where: { id: storeId }, select: { deletedAt: true } });
    if (!current) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    if (current.deletedAt) throw new Error(STORE_ERROR_MESSAGES.ALREADY_CLOSED);

    if (await hasOpenOrdersAtStoreData(storeId, tx)) {
      throw new Error(STORE_ERROR_MESSAGES.HAS_OPEN_ORDERS);
    }

    // Cajas spec §4.12: a plain read, no register or shift lock — whoever holds
    // the store FOR UPDATE never waits for a register or a shift (§4.0, point 2).
    if (hasCashRegisters && (await hasOpenCashShiftsData(tx, storeId))) {
      throw new Error(STORE_ERROR_MESSAGES.HAS_OPEN_CASH_SHIFTS);
    }

    if (await isStoreOwnerPendingDeletionData(storeId, userId, tx)) {
      throw new Error(STORE_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    // Captured before closing, purely for visibility (docs/inventory-store-close.md
    // hallazgo 1) — nothing below resolves these, they're reported, not blocked on.
    unresolvedBatchItems = await getUnresolvedBatchItemsByStoreData(storeId, tx);

    // Same spirit (Q3): cash left in the registers and pending supplier payments
    // are reported, not blocked on.
    if (hasCashRegisters) cashLeftovers = await getStoreCashLeftoversData(tx, storeId);

    await deleteStoreData(storeId, tx);
    await archiveStoreBranchesData(storeId, tx);
    await deactivateStoreEmployeesByStoreData(storeId, tx);
    await cancelPendingStoreInvitationsByStoreData(storeId, tx);
  });

  await disconnectMercadoPagoService(storeId).catch((e) =>
    console.error('[deleteStoreService] MercadoPago disconnect error:', e)
  );

  return { subdomain: store.subdomain, name: store.name, unresolvedBatchItems, ...cashLeftovers };
}
