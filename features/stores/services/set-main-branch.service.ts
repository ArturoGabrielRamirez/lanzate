import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreBranchesData } from '@/features/stores/data';
import { setBranchAsMainData } from '@/features/stores/data/set-branch-as-main.data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';
import { prisma } from '@/lib/prisma';

/**
 * Set Main Branch Service
 *
 * Promotes a branch to "main", atomically demoting whichever branch was
 * main before. This is the only supported way to change which branch is
 * main — updateBranchService never touches isMain, precisely so a store
 * can't end up with zero or two main branches via a generic edit.
 */
export async function setMainBranchService(
    branchId: string,
    storeId: string,
    userId: string
): Promise<void> {
    const access = await verifyStoreAccessByIdData(storeId, userId, 'can_manage_branches');
    if (!access) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

    // Read + write within the same transaction — re-checking against a
    // tx-scoped read closes the TOCTOU window a pre-transaction read would leave open.
    await prisma.$transaction(async (tx) => {
        const branches = await getStoreBranchesData(storeId, tx);
        const branch = branches.find((b) => b.id === branchId);
        if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

        if (branch.isMain) return;

        const previousMain = branches.find((b) => b.isMain) ?? null;

        await setBranchAsMainData(branchId, previousMain?.id ?? null, tx);
    });
}
