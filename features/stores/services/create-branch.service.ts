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
import { AccountType } from '@prisma/client';

import { createBranchData, countStoreBranchesData, getOwnedStoreByIdData, getStoreBranchesData } from '@/features/stores/data';
import type { Branch } from '@/features/stores/types/branch';
import type { CreateBranchDataInput } from '@/features/stores/types/data';
import { hasReachedBranchesPerStoreLimit } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

export async function createBranchService(
    input: CreateBranchDataInput,
    userId: string
): Promise<Branch> {
    const ownedStore = await getOwnedStoreByIdData(input.storeId, userId);

    if (!ownedStore) {
        throw new Error('errors.store.notFound');
    }

    const subscription = await getUserSubscriptionData(userId);
    const accountType = subscription?.accountType ?? AccountType.FREE;

    const currentBranchCount = await countStoreBranchesData(input.storeId);

    if (hasReachedBranchesPerStoreLimit(accountType, currentBranchCount)) {
        const errorKey =
            accountType === AccountType.FREE
                ? 'errors.branch.limitReached.free'
                : accountType === AccountType.PRO
                    ? 'errors.branch.limitReached.pro'
                    : 'errors.branch.limitReached.exceeded';

        throw new Error(errorKey);
    }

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
