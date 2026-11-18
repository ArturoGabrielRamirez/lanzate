import { archiveBranchCashRegistersData } from '@/features/cash-registers/data/archive-branch-cash-registers.data';
import { lockStoreForCashData } from '@/features/cash-registers/data/cash-locks.data';
import { assertBranchHasNoCashBlockersService } from '@/features/cash-registers/services/branch-cash-blockers.service';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreBranchesData } from '@/features/stores/data';
import { deleteBranchData } from '@/features/stores/data/delete-branch.data';
import { discardBranchInventoryData } from '@/features/stores/data/discard-branch-inventory.data';
import { discardBranchProductBatchesData } from '@/features/stores/data/discard-branch-product-batches.data';
import { getBranchStockSummaryData } from '@/features/stores/data/get-branch-stock-summary.data';
import { hasOpenOrdersAtBranchData } from '@/features/stores/data/has-open-orders-at-branch.data';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { lockBranchesForUpdate } from '@/features/stores/data/lock-branches-for-update.data';
import { transferBranchInventoryData } from '@/features/stores/data/transfer-branch-inventory.data';
import { transferBranchProductBatchesData } from '@/features/stores/data/transfer-branch-product-batches.data';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';
import { prisma } from '@/lib/prisma';

/**
 * Delete Branch Service
 *
 * Archives a branch (soft-delete) instead of removing it — Order, OrderPayment,
 * OrderFulfillment and InventoryMovement rows keep pointing to a valid branchId
 * so sales/billing history survives.
 *
 * Store access (owner or employee with can_manage_branches, and that the
 * store isn't closed) is verified by the caller via requireStoreAccessForAction.
 *
 * Business rules:
 * - Blocks deletion if it's the only branch in the store.
 * - Blocks deletion of a main branch (reassign main first — see transferMainAndDeleteBranchService).
 * - Blocks deletion while the branch has open orders (QUOTE/OPEN) — their
 *   InventoryReservation rows would otherwise reference VariantInventory
 *   rows the stock resolution step is about to move or delete.
 * - If the branch has current stock, a stockResolution (transfer or discard) is required.
 * - Blocks archiving while the store owner's account has a pending deletion
 *   — an employee with can_manage_branches can trigger this, and the
 *   owner's own route gate doesn't restrict them, so the owner could lose a
 *   branch they never saw coming while locked out of the branches screen.
 *   Archiving isn't trivially correctable (stock transfer/discard, no
 *   "reopen") the way an extra branch from createBranchService would be —
 *   same irreversibility reasoning as blocking store closure. Also blocks
 *   if the ACTOR (not the owner) has their own pending deletion — the route
 *   gate for that is page-render-only, not a Server Action guarantee. See
 *   docs/account-store-branch-lifecycle.md §3.2 and §7 (#14).
 * - Blocks archiving while the branch has an open cash shift, cash left in a
 *   register or a pending supplier payment, and archives the branch's cash
 *   registers with it (agent-os/specs/2026-11-10-cajas/spec.md §4.12, S7).
 *   Lock order of that spec's §4.0: store KEY SHARE (T26) → branches FOR
 *   UPDATE → … → registers NO KEY UPDATE. The transaction uses
 *   STOCK_TRANSACTION_OPTIONS so the wait for the store row (up to the 10 s
 *   `SET LOCAL lock_timeout` of its first statement) isn't cut by Prisma's default 5 s.
 *
 * Locks the branch row (FOR UPDATE) before the open-orders check — without
 * it, a new POS sale could be created at this branch in the instant between
 * that check and the deletedAt write below, since a plain SELECT on the
 * other side never blocks on this transaction's lock under Postgres MVCC.
 * createOrderTransaction reads the same row with FOR KEY SHARE so the two
 * sides actually contend instead of racing past each other.
 *
 * When stockResolution is a transfer, the destination branch is locked
 * together with branchId (same lockBranchesForUpdate call, sorted order) —
 * without it, a concurrent archive of the destination branch could commit
 * between the stale branches read below and the transfer write, leaving
 * real stock pointed at an already-archived branch.
 */
export async function deleteBranchService(
    branchId: string,
    storeId: string,
    actorUserId: string,
    stockResolution?: BranchStockResolutionInput
): Promise<void> {
    // Everything from here on reads and writes within the same transaction —
    // re-checking the invariants against tx-scoped reads closes the TOCTOU
    // window a separate pre-transaction read would leave open.
    await prisma.$transaction(async (tx) => {
        // The pooler in front of the database ignores the connection-level lock_timeout of
        // lib/prisma.ts (measured 2026-11-18: it reads 0), so each transaction sets its own (cajas spec §4.0).
        await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

        // T26 (cajas spec §4.0, §4.12): the store KEY SHARE goes first, before any
        // branch — the abandoned-store cron holds the store FOR UPDATE and then
        // archives its branches, so taking the branch first could cross with it.
        await lockStoreForCashData(tx, storeId);

        const idsToLock = stockResolution?.type === 'transfer'
            ? [branchId, stockResolution.destinationBranchId]
            : [branchId];
        await lockBranchesForUpdate(tx, idsToLock);

        const branches = await getStoreBranchesData(storeId, tx);
        if (branches.length <= 1) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_LAST);

        const branch = branches.find((b) => b.id === branchId);
        if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        if (branch.isMain) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_MAIN);

        if (await hasOpenOrdersAtBranchData(branchId, tx)) {
            throw new Error(BRANCH_ERROR_MESSAGES.HAS_OPEN_ORDERS);
        }

        // S7: open shifts, cash left in a register, pending supplier payments.
        // Plain reads behind the branch's FOR UPDATE; nothing is read for a
        // store outside the cash-registers release flag.
        await assertBranchHasNoCashBlockersService(tx, storeId, branchId);

        if (await isStoreOwnerPendingDeletionData(storeId, actorUserId, tx)) {
            throw new Error(BRANCH_ERROR_MESSAGES.OWNER_PENDING_DELETION);
        }

        const stockRows = await getBranchStockSummaryData(branchId, tx);
        const hasStock = stockRows.some((row) => row.quantity > 0);

        if (hasStock && !stockResolution) {
            throw new Error(BRANCH_ERROR_MESSAGES.STOCK_RESOLUTION_REQUIRED);
        }

        if (stockResolution?.type === 'transfer') {
            const destination = branches.find((b) => b.id === stockResolution.destinationBranchId);
            if (!destination || destination.id === branchId) {
                throw new Error(BRANCH_ERROR_MESSAGES.INVALID_DESTINATION_BRANCH);
            }
        }

        if (hasStock && stockResolution?.type === 'transfer') {
            await transferBranchInventoryData(branchId, stockResolution.destinationBranchId, actorUserId, tx);
            await transferBranchProductBatchesData(branchId, stockResolution.destinationBranchId, tx);
        } else if (hasStock && stockResolution?.type === 'discard') {
            await discardBranchInventoryData(branchId, actorUserId, tx);
            await discardBranchProductBatchesData(branchId, tx);
        } else if (hasStock) {
            // stockResolution is validated by the Action, but this guard stays as a
            // last line of defense — without it, a type outside 'transfer'/'discard'
            // would silently skip both branches above and still fall through to the
            // archive below, leaving real stock orphaned on a deleted branch.
            throw new Error(BRANCH_ERROR_MESSAGES.INVALID_STOCK_RESOLUTION_TYPE);
        }

        await deleteBranchData(
            branchId,
            tx,
            hasStock && stockResolution?.type === 'transfer' ? stockResolution.destinationBranchId : null,
        );

        // The registers follow their branch (cajas spec §4.12): NO KEY UPDATE
        // through the UPDATE itself, never FOR UPDATE on cash_registers.
        await archiveBranchCashRegistersData(tx, branchId);
    }, STOCK_TRANSACTION_OPTIONS);
}
