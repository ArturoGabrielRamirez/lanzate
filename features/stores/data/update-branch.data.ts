/**
 * Update Branch Data Function
 *
 * Pure database operation to update an existing branch record.
 * Does NOT contain business logic - only database interaction.
 *
 * @param id - The ID of the branch to update
 * @param input - The fields to update (name, phone, email, address, openingHours, isMain)
 * @returns The updated branch record
 *
 * @example
 * const branch = await updateBranchData('branch-123', {
 *   name: 'Updated Branch Name',
 *   isMain: false
 * });
 */
import type { Branch } from '@/features/stores/types/branch';
import type { UpdateBranchDataInput } from '@/features/stores/types/data';
import { prisma } from '@/lib/prisma';

export async function updateBranchData(
    id: string,
    input: UpdateBranchDataInput
): Promise<Branch> {
    const branch = await prisma.branch.update({
        where: { id },
        data: input,
    });

    return branch;
}
