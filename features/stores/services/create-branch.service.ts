/**
 * Create Branch Service
 *
 * Business logic for creating a new branch within a store.
 * - Ensures only one main branch exists per store if creating a main branch.
 * - Calls the data layer to persist the branch.
 *
 * Store access (ownership/permission, and that the store isn't closed) is
 * verified by the caller via requireStoreAccessForAction — this service
 * trusts storeId is already authorized.
 *
 * The branch limit is a property of the store, not of whoever is creating
 * the branch: it's gated by the store OWNER's plan, never the acting
 * employee's own (unrelated) subscription. Callers must pass the store's
 * ownerId here, not the authenticated user's id.
 *
 * The limit check, the "only one main branch" check, and the insert all run
 * inside the SAME transaction, behind a row lock on the `stores` row
 * (`SELECT ... FOR UPDATE`) — same pattern used by createStoreService and by
 * computeAvailableQuantity for inventory. Without the lock, two concurrent
 * requests for the same store could both read "under the limit" (or "no
 * main branch yet") before either insert commits, and both succeed.
 *
 * @param input - Branch creation input
 * @param ownerId - The store owner's id — used to resolve the branch-limit plan
 * @returns The created branch record
 * @throws Error if a main branch already exists and attempting to create another one.
 *
 * @example
 * const branch = await createBranchService({
 *   name: 'Secondary Branch',
 *   storeId: 'store-123',
 *   isMain: false
 * }, store.ownerId);
 */
import { AccountType, Prisma } from '@prisma/client';

import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { createBranchData, countStoreBranchesData, getStoreBranchesData } from '@/features/stores/data';
import type { Branch } from '@/features/stores/types/branch';
import type { CreateBranchDataInput } from '@/features/stores/types/data';
import { hasReachedBranchesPerStoreLimit } from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

export async function createBranchService(
    input: CreateBranchDataInput,
    ownerId: string
): Promise<Branch> {
    return prisma.$transaction(async (tx) => {
        // Lock the store row so a concurrent createBranchService call for the
        // same store waits here instead of racing the checks below.
        await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "stores" WHERE "id" = ${input.storeId} FOR UPDATE`);

        const subscription = await tx.subscription.findUnique({ where: { userId: ownerId } });
        const accountType = subscription?.accountType ?? AccountType.FREE;

        const currentBranchCount = await countStoreBranchesData(input.storeId, tx);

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
            const existingBranches = await getStoreBranchesData(input.storeId, tx);
            const hasMainBranch = existingBranches.some((b) => b.isMain);

            if (hasMainBranch) {
                throw new Error(BRANCH_ERROR_MESSAGES.MAIN_ALREADY_EXISTS);
            }
        }

        return createBranchData(input, tx);
    });
}
