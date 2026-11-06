import { prisma } from '@/lib/prisma';

/**
 * Whether branchId is one of storeId's own branches. Actions that check
 * permission over storeId (requireStoreAccessForAction) and then read by
 * branchId need it — otherwise a valid owner/employee could pass another
 * store's branchId. Same check as updateBranchPaymentMethodsData (docs/branch-create.md #68).
 */
export async function isStoreBranchData(branchId: string, storeId: string): Promise<boolean> {
    const branch = await prisma.branch.findFirst({ where: { id: branchId, storeId }, select: { id: true } });
    return branch !== null;
}
