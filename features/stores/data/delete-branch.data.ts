import { prisma } from '@/lib/prisma';

/**
 * Delete Branch Data
 *
 * Pure database operation — deletes the branch record.
 * VariantInventory records cascade-delete automatically via the DB relation.
 * Ownership and business-rule validation must happen at the service layer.
 */
export async function deleteBranchData(branchId: string): Promise<void> {
    await prisma.branch.delete({ where: { id: branchId } });
}
