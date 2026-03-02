/**
 * Create Branch Service
 *
 * Business logic for creating a new branch within a store.
 * - Ensures only one main branch exists per store if creating a main branch.
 * - Calls the data layer to persist the branch.
 *
 * @param input - Branch creation input
 * @returns The created branch record
 * @throws Error if a main branch already exists and attempting to create another one.
 *
 * @example
 * const branch = await createBranchService({
 *   name: 'Secondary Branch',
 *   storeId: 'store-123',
 *   isMain: false
 * });
 */
import { createBranchData, getStoreBranchesData } from '@/features/stores/data';
import type { Branch } from '@/features/stores/types/branch';
import type { CreateBranchDataInput } from '@/features/stores/types/data';

export async function createBranchService(
    input: CreateBranchDataInput
): Promise<Branch> {
    // If attempting to create a main branch, verify one doesn't already exist
    if (input.isMain) {
        const existingBranches = await getStoreBranchesData(input.storeId);
        const hasMainBranch = existingBranches.some((b) => b.isMain);

        if (hasMainBranch) {
            throw new Error('errors.branch.mainAlreadyExists');
        }
    }

    // Call data layer to create the branch
    const branch = await createBranchData(input);

    return branch;
}
