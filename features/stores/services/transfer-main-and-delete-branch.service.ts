import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { deleteBranchData } from '@/features/stores/data/delete-branch.data';
import { discardBranchInventoryData } from '@/features/stores/data/discard-branch-inventory.data';
import { getBranchStockSummaryData } from '@/features/stores/data/get-branch-stock-summary.data';
import { hasOpenOrdersAtBranchData } from '@/features/stores/data/has-open-orders-at-branch.data';
import { getStoreBranchesData } from '@/features/stores/data';
import { transferBranchInventoryData } from '@/features/stores/data/transfer-branch-inventory.data';
import { transferBranchProductBatchesData } from '@/features/stores/data/transfer-branch-product-batches.data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';
import { prisma } from '@/lib/prisma';

/**
 * Transfers the "main" flag to another branch, then archives (soft-deletes)
 * the previous main branch. See deleteBranchService for why this is a
 * soft-delete rather than a physical DELETE.
 */
export async function transferMainAndDeleteBranchService(
    branchId: string,
    newMainBranchId: string,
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

        await tx.branch.update({ where: { id: newMainBranchId }, data: { isMain: true } });

        if (hasStock && stockResolution?.type === 'transfer') {
            await transferBranchInventoryData(branchId, stockResolution.destinationBranchId, tx);
            await transferBranchProductBatchesData(branchId, stockResolution.destinationBranchId, tx);
        } else if (hasStock && stockResolution?.type === 'discard') {
            await discardBranchInventoryData(branchId, tx);
        }

        await deleteBranchData(branchId, tx);
    });
}
