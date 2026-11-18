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
import { setBranchAsMainData } from '@/features/stores/data/set-branch-as-main.data';
import { transferBranchInventoryData } from '@/features/stores/data/transfer-branch-inventory.data';
import { transferBranchProductBatchesData } from '@/features/stores/data/transfer-branch-product-batches.data';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';
import { prisma } from '@/lib/prisma';

/**
 * Transfers the "main" flag to another branch, then archives (soft-deletes)
 * the previous main branch. See deleteBranchService for why this is a
 * soft-delete rather than a physical DELETE.
 *
 * Store access is verified by the caller via requireStoreAccessForAction.
 *
 * Also blocks while the store owner's account has a pending deletion — same
 * reasoning as deleteBranchService (the branch being archived here is
 * always the main one, so the stakes are if anything higher) — and also
 * while the ACTOR's own account has a pending deletion, for the same
 * Server-Action-bypass reason (docs/account-store-branch-lifecycle.md §7, #14).
 *
 * Locks the branch-to-delete row (FOR UPDATE) before the open-orders check —
 * same race, same reasoning as deleteBranchService: without it, a new POS
 * sale could land on this branch between that check and the deletedAt
 * write, since createOrderTransaction's FOR KEY SHARE read only contends
 * with a lock actually held here.
 *
 * When stockResolution is a transfer, the destination branch is locked
 * together with branchId (same lockBranchesForUpdate call, sorted order) —
 * same reasoning as deleteBranchService, closes the same TOCTOU window on
 * the transfer destination. newMainBranchId is locked in that same call too
 * (see docs/branch-delete.md #87, now fixed) — without it, a concurrent
 * archive of the new-main candidate could promote it to isMain: true on an
 * already-archived row, leaving the store with zero active main branches.
 *
 * Cash registers (agent-os/specs/2026-11-10-cajas/spec.md §4.0, §4.12): same
 * as deleteBranchService — store KEY SHARE first (T26), the S7 blockers after
 * the open-orders check, the branch's registers archived with it, and
 * STOCK_TRANSACTION_OPTIONS on the transaction.
 */
export async function transferMainAndDeleteBranchService(
    branchId: string,
    newMainBranchId: string,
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
            ? [branchId, newMainBranchId, stockResolution.destinationBranchId]
            : [branchId, newMainBranchId];
        await lockBranchesForUpdate(tx, idsToLock);

        const branches = await getStoreBranchesData(storeId, tx);
        if (branches.length <= 1) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_LAST);

        if (newMainBranchId === branchId) {
            throw new Error(BRANCH_ERROR_MESSAGES.NEW_MAIN_SAME_AS_CURRENT);
        }

        const branchToDelete = branches.find((b) => b.id === branchId);
        if (!branchToDelete) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        if (!branchToDelete.isMain) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_MAIN);

        const newMain = branches.find((b) => b.id === newMainBranchId);
        if (!newMain) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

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

        // Demotes `branchId` (isMain: false) as part of the same write that promotes
        // `newMainBranchId` — without it, the archived branch keeps isMain: true
        // alongside the new one, and any findFirst({ isMain: true }) without an
        // explicit deletedAt filter/orderBy can resolve to the archived row.
        await setBranchAsMainData(newMainBranchId, branchId, tx);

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
