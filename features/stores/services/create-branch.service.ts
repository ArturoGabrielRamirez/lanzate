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

import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { createBranchData, countStoreBranchesData, getStoreBranchesData } from '@/features/stores/data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';
import type { Branch } from '@/features/stores/types/branch';
import type { CreateBranchDataInput } from '@/features/stores/types/data';
import { hasReachedBranchesPerStoreLimit } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

export async function createBranchService(
    input: CreateBranchDataInput,
    userId: string
): Promise<Branch> {
    const access = await verifyStoreAccessByIdData(input.storeId, userId, 'can_manage_branches');

    if (!access) {
        throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const subscription = await getUserSubscriptionData(userId);
    const accountType = subscription?.accountType ?? AccountType.FREE;

    const currentBranchCount = await countStoreBranchesData(input.storeId);

    if (hasReachedBranchesPerStoreLimit(accountType, currentBranchCount)) {
        const errorKey =
            accountType === AccountType.FREE
                ? BRANCH_ERROR_MESSAGES.LIMIT_REACHED_FREE
                : accountType === AccountType.PRO
                    ? BRANCH_ERROR_MESSAGES.LIMIT_REACHED_PRO
                    : BRANCH_ERROR_MESSAGES.LIMIT_REACHED_EXCEEDED;

        throw new Error(errorKey);
    }

    // If attempting to create a main branch, verify one doesn't already exist
    if (input.isMain) {
        const existingBranches = await getStoreBranchesData(input.storeId);
        const hasMainBranch = existingBranches.some((b) => b.isMain);

        if (hasMainBranch) {
            throw new Error(BRANCH_ERROR_MESSAGES.MAIN_ALREADY_EXISTS);
        }
    }

    // Call data layer to create the branch
    const branch = await createBranchData(input);

    return branch;
}
