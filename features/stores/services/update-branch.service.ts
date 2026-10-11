/**
 * Update Branch Service
 *
 * Business logic for updating an existing branch within a store.
 * Store access (owner or employee with can_manage_branches, and that the
 * store isn't closed) is verified by the caller via requireStoreAccessForAction.
 *
 * isMain is intentionally stripped from every update: it can never be set
 * through this generic path. Promoting a branch to main always demotes the
 * previous one atomically (see setMainBranchService) — allowing isMain here
 * would let a store end up with zero or two main branches.
 *
 * @param branchId - The ID of the branch to update
 * @param input - The fields to update
 * @returns The updated branch record
 *
 * @example
 * const branch = await updateBranchService('branch-123', {
 *   name: 'Updated Branch Name',
 * });
 */
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { branchNameExistsData, updateBranchData } from '@/features/stores/data';
import type { Branch } from '@/features/stores/types/branch';
import type { UpdateBranchDataInput } from '@/features/stores/types/data';

export async function updateBranchService(
    branchId: string,
    storeId: string,
    input: UpdateBranchDataInput
): Promise<Branch> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- stripped intentionally, see docblock
    const { isMain: _isMain, ...safeInput } = input;

    // Renaming is a second way to end up with two branches sharing a name —
    // createBranchService only guards the insert, so a rename needs the same
    // check (docs/branch-create.md #70). Only runs when name is actually
    // part of this update; backstopped either way by the partial unique index.
    if (safeInput.name && (await branchNameExistsData(storeId, safeInput.name, branchId))) {
        throw new Error(BRANCH_ERROR_MESSAGES.NAME_TAKEN);
    }

    const branch = await updateBranchData(branchId, safeInput);

    return branch;
}
