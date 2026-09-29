import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData, getStoreBranchesData } from '@/features/stores/data';
import { setBranchAsMainData } from '@/features/stores/data/set-branch-as-main.data';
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
    const ownedStore = await getOwnedStoreByIdData(storeId, userId);
    if (!ownedStore) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

    const branches = await getStoreBranchesData(storeId);
    const branch = branches.find((b) => b.id === branchId);
    if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    if (branch.isMain) return;

    const previousMain = branches.find((b) => b.isMain) ?? null;

    await prisma.$transaction(async (tx) => {
        await setBranchAsMainData(branchId, previousMain?.id ?? null, tx);
    });
}
