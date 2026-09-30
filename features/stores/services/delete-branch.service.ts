import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreBranchesData } from '@/features/stores/data';
import { deleteBranchData } from '@/features/stores/data/delete-branch.data';
import { discardBranchInventoryData } from '@/features/stores/data/discard-branch-inventory.data';
import { getBranchStockSummaryData } from '@/features/stores/data/get-branch-stock-summary.data';
import { hasOpenOrdersAtBranchData } from '@/features/stores/data/has-open-orders-at-branch.data';
import { transferBranchInventoryData } from '@/features/stores/data/transfer-branch-inventory.data';
import { transferBranchProductBatchesData } from '@/features/stores/data/transfer-branch-product-batches.data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';
import { prisma } from '@/lib/prisma';

/**
 * Delete Branch Service
 *
 * Archives a branch (soft-delete) instead of removing it — Order, OrderPayment,
 * OrderFulfillment and InventoryMovement rows keep pointing to a valid branchId
 * so sales/billing history survives.
 *
 * Business rules:
 * - Verifies store access (owner or employee with can_manage_branches).
 * - Blocks deletion if it's the only branch in the store.
 * - Blocks deletion of a main branch (reassign main first — see transferMainAndDeleteBranchService).
 * - Blocks deletion while the branch has open orders (QUOTE/OPEN) — their
 *   InventoryReservation rows would otherwise reference VariantInventory
 *   rows the stock resolution step is about to move or delete.
 * - If the branch has current stock, a stockResolution (transfer or discard) is required.
 */
export async function deleteBranchService(
    branchId: string,
    storeId: string,
    userId: string,
    stockResolution?: BranchStockResolutionInput
): Promise<void> {
    const access = await verifyStoreAccessByIdData(storeId, userId, 'can_manage_branches');
    if (!access) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

    // Everything from here on reads and writes within the same transaction —
    // re-checking the invariants against tx-scoped reads closes the TOCTOU
    // window a separate pre-transaction read would leave open.
    await prisma.$transaction(async (tx) => {
        const branches = await getStoreBranchesData(storeId, tx);
        if (branches.length <= 1) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_LAST);

        const branch = branches.find((b) => b.id === branchId);
        if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        if (branch.isMain) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_MAIN);

        if (await hasOpenOrdersAtBranchData(branchId, tx)) {
            throw new Error(BRANCH_ERROR_MESSAGES.HAS_OPEN_ORDERS);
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
            await transferBranchInventoryData(branchId, stockResolution.destinationBranchId, tx);
            await transferBranchProductBatchesData(branchId, stockResolution.destinationBranchId, tx);
        } else if (hasStock && stockResolution?.type === 'discard') {
            await discardBranchInventoryData(branchId, tx);
        }

        await deleteBranchData(branchId, tx);
    });
}
