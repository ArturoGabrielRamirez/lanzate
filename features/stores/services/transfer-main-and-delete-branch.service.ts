import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData, getStoreBranchesData } from '@/features/stores/data';
import { prisma } from '@/lib/prisma';

export async function transferMainAndDeleteBranchService(
    branchId: string,
    newMainBranchId: string,
    storeId: string,
    userId: string
): Promise<void> {
    const ownedStore = await getOwnedStoreByIdData(storeId, userId);
    if (!ownedStore) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

    const branches = await getStoreBranchesData(storeId);

    const branchToDelete = branches.find((b) => b.id === branchId);
    if (!branchToDelete) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    if (!branchToDelete.isMain) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_MAIN);

    const newMain = branches.find((b) => b.id === newMainBranchId);
    if (!newMain) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

    await prisma.$transaction([
        prisma.branch.update({ where: { id: newMainBranchId }, data: { isMain: true } }),
        prisma.branch.delete({ where: { id: branchId } }),
    ]);
}
