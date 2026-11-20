/**
 * Force-Close Abandoned Stores Service
 *
 * Closes every store whose owner's account has been anonymized — the
 * 30-day account-deletion grace period has lapsed and there's no owner
 * left to manage the store.
 *
 * Unlike the self-service deleteStoreService, this does NOT block on open
 * orders: there is no owner left to resolve them, so the store must close
 * regardless. It reuses deleteStoreData (the same soft-close update Phase 2
 * built), just skips deleteStoreService's open-orders guard.
 *
 * Also disconnects the store's MercadoPago marketplace connection, if any —
 * no owner left to manage it, and leaving a seller's OAuth tokens stored
 * against an anonymized account is its own data-hygiene problem.
 *
 * Also deactivates active StoreEmployee rows and cancels pending
 * StoreInvitations for the store, same as the self-service close path —
 * there's no owner left to manage staff on an abandoned store either.
 *
 * Also archives (soft-deletes) the store's still-active branches, same as
 * the self-service close path — see deleteStoreService for why this
 * matters (Branch.deletedAt staying null for a closed store let the AI
 * assistant read/write against it; docs/account-store-branch-lifecycle.md
 * §2.2). Arguably more important here than in the self-service path: an
 * abandoned store has no owner left to notice or care, so a dangling
 * "active" branch sits unflagged indefinitely instead of just until the
 * next login.
 *
 * Called only by the /api/stores/close-abandoned cron endpoint — never
 * directly by a user-facing action.
 *
 * Cash registers (agent-os/specs/2026-11-10-cajas/spec.md §4.0, §4.12, T16),
 * only for a store inside the cash-registers release flag:
 * - BEFORE the store's transaction, closes every open shift without a count
 *   (AUTO_STORE_CLOSED), one transaction per shift (store KEY SHARE →
 *   register → shift). Never with the store held FOR UPDATE: whoever holds
 *   it must not wait for a register or a shift.
 * - Inside the store's transaction, after the FOR UPDATE, re-reads: if a
 *   shift is still open (someone opened one meanwhile, or a close failed),
 *   that store is NOT closed on this run and the next run retries it.
 * - Attaches the cash left in the registers and the pending supplier
 *   payments to the STORE_DELETED log entry, as the self-service close does.
 *
 * Also attaches, to that same STORE_DELETED log entry, any ProductBatch on
 * hold (holdStatus: 'PENDING_CREDIT') or BatchAdjustment still PENDING at
 * the moment of closing — purely for visibility, not blocked on. There is
 * no owner left on this path to resolve them, and the store's renamed
 * subdomain makes them permanently unreachable to anyone else too (docs/
 * inventory-store-close.md hallazgo 1).
 *
 * Also attaches, same log entry, any Order still QUOTE/OPEN for the store
 * and the ACTIVE InventoryReservation rows tied to them — this is the one
 * path that never calls hasOpenOrdersAtStoreData (see file-level doc above:
 * "does NOT block on open orders"), so an order that was already open
 * before the owner's account deletion request and never got resolved
 * during the 30-day grace period closes with the store, stranding its
 * reservations too. Purely for visibility, same reasoning as the batch
 * items above (docs/inventory-store-close.md hallazgo 2).
 */

import { Prisma } from '@prisma/client';

import { getStoreCashLeftoversData } from '@/features/cash-registers/data/get-store-cash-leftovers.data';
import { hasOpenCashShiftsData } from '@/features/cash-registers/data/has-open-cash-shifts.data';
import { autoCloseStoreCashShiftsService } from '@/features/cash-registers/services/auto-close-store-cash-shifts.service';
import type { StoreCashLeftovers } from '@/features/cash-registers/types/cash-registers.types';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { cancelPendingStoreInvitationsByStoreData } from '@/features/employees/data/cancel-store-invitations.data';
import { deactivateStoreEmployeesByStoreData } from '@/features/employees/data/deactivate-store-employees.data';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { disconnectMercadoPagoService } from '@/features/marketplace/services/disconnect-mercadopago.service';
import { getUnresolvedBatchItemsByStoreData, type UnresolvedBatchItems } from '@/features/product-expiry/data/get-unresolved-batch-items-by-store.data';
import { archiveStoreBranchesData } from '@/features/stores/data/archive-store-branches.data';
import { deleteStoreData } from '@/features/stores/data/delete-store.data';
import { getStoresOfAnonymizedOwnersData } from '@/features/stores/data/get-stores-of-anonymized-owners.data';
import { getStrandedOpenOrdersAtStoreData, type StrandedOpenOrders } from '@/features/stores/data/get-stranded-open-orders-at-store.data';
import { prisma } from '@/lib/prisma';

export interface ForceCloseAbandonedStoresResult {
  closedCount: number;
  closedSubdomains: string[];
}

export async function forceCloseAbandonedStoresService(): Promise<ForceCloseAbandonedStoresResult> {
  const candidates = await getStoresOfAnonymizedOwnersData();
  const closedSubdomains: string[] = [];

  for (const store of candidates) {
    let unresolvedBatchItems: UnresolvedBatchItems = { pendingHoldBatchIds: [], pendingAdjustmentIds: [] };
    let strandedOpenOrders: StrandedOpenOrders = { openOrderIds: [], activeReservationIds: [] };
    let cashLeftovers: Partial<StoreCashLeftovers> = {};

    // T16: no owner is left to close the open shifts, so they close without a
    // count — each in its own transaction, before this store's FOR UPDATE below.
    const hasCashRegisters = isCashRegistersAvailable(store.id);
    if (hasCashRegisters) await autoCloseStoreCashShiftsService(store.id, store.ownerId);

    // Lock the store row before re-checking inside the transaction — a
    // plain tx-scoped read does NOT close the TOCTOU window under Postgres'
    // default READ COMMITTED (a duplicate cron retry could read
    // deletedAt=null before either run commits). Same pattern as
    // deleteStoreService (docs/store-delete.md §Hallazgos #57).
    const didClose = await prisma.$transaction(async (tx) => {
      // The pooler ignores the connection-level lock_timeout of lib/prisma.ts (it reads 0), so this
      // transaction sets its own (cajas spec §4.0).
      await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

      await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "stores" WHERE "id" = ${store.id} FOR UPDATE`);

      const current = await tx.store.findUnique({ where: { id: store.id }, select: { deletedAt: true } });
      if (!current || current.deletedAt) return false;

      // T16: a shift opened (or left open by a failed close) since the closes
      // above — plain read, no lock. This store waits for the next run.
      if (hasCashRegisters && (await hasOpenCashShiftsData(tx, store.id))) return false;

      // Captured before closing, purely for visibility (docs/inventory-store-close.md
      // hallazgo 1) — nothing below resolves these, they're reported, not blocked on.
      unresolvedBatchItems = await getUnresolvedBatchItemsByStoreData(store.id, tx);

      // Same spirit, hallazgo 2: this path never calls hasOpenOrdersAtStoreData, so
      // an order that was already QUOTE/OPEN before the owner's account-deletion
      // request (and never resolved during the 30-day grace period) closes with the
      // store, stranding its ACTIVE reservations too. Captured, not blocked on.
      strandedOpenOrders = await getStrandedOpenOrdersAtStoreData(store.id, tx);

      // Cash left in the registers and pending supplier payments (Q3): captured, not blocked on.
      if (hasCashRegisters) cashLeftovers = await getStoreCashLeftoversData(tx, store.id);

      await deleteStoreData(store.id, tx);
      await archiveStoreBranchesData(store.id, tx);
      await deactivateStoreEmployeesByStoreData(store.id, tx);
      await cancelPendingStoreInvitationsByStoreData(store.id, tx);
      return true;
    });

    if (!didClose) continue;

    closedSubdomains.push(store.subdomain);

    await disconnectMercadoPagoService(store.id).catch((e) =>
      console.error('[forceCloseAbandonedStoresService] MercadoPago disconnect error:', e)
    );

    const hasUnresolvedBatchItems =
      unresolvedBatchItems.pendingHoldBatchIds.length > 0 || unresolvedBatchItems.pendingAdjustmentIds.length > 0;
    const hasStrandedOpenOrders = strandedOpenOrders.openOrderIds.length > 0;

    const metadata: Record<string, unknown> = {
      ...(hasUnresolvedBatchItems ? unresolvedBatchItems : {}),
      ...(hasStrandedOpenOrders ? strandedOpenOrders : {}),
      ...(cashLeftovers.cashLeftInRegisters?.length ? { cashLeftInRegisters: cashLeftovers.cashLeftInRegisters } : {}),
      ...(cashLeftovers.pendingSupplierPaymentIds?.length
        ? { pendingSupplierPaymentIds: cashLeftovers.pendingSupplierPaymentIds }
        : {}),
    };

    insertActivityLog({
      userId: store.ownerId,
      storeId: store.id,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: store.id,
      details: 'Store closed automatically — owner account deletion grace period lapsed.',
      detail: { key: 'storeClosedAccountDeletion' },
      ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
    }).catch((e) => console.error('[forceCloseAbandonedStoresService] Log error:', e));
  }

  return { closedCount: closedSubdomains.length, closedSubdomains };
}
