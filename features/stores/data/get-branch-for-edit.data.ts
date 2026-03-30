/**
 * Get Branch For Edit Data Function
 *
 * Pure database operation to fetch a branch record by ID
 * for use in edit forms. Also includes the total branch count
 * for the store so the edit form can lock isMain when appropriate.
 */
import type { BranchForEdit } from '@/features/stores/types/edit-branch-form.types';
import { prisma } from '@/lib/prisma';

export async function getBranchForEditData(branchId: string): Promise<BranchForEdit | null> {
    const branch = await prisma.branch.findUnique({
        where: { id: branchId },
        select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            address: true,
            openingHours: true,
            isMain: true,
            storeId: true,
            store: {
                select: {
                    _count: { select: { branches: true } },
                },
            },
        },
    });

    if (!branch) return null;

    const { store, ...rest } = branch;
    return { ...rest, branchCount: store._count.branches } as BranchForEdit;
}
