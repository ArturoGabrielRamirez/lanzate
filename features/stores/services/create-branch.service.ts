/**
 * Create Branch Service
 *
 * Business logic for creating a new branch within a store.
 * - Ensures only one main branch exists per store if creating a main branch.
 * - Calls the data layer to persist the branch.
 *
 * Store access (ownership/permission) is verified by the caller via
 * requireStoreAccessForAction before this runs. This service additionally
 * re-checks store.deletedAt itself, tx-scoped under the same row lock used
 * for the plan-limit count below — the caller's CLOSED check happens before
 * this transaction opens, so it can't see a concurrent store closure that
 * lands in between (docs/account-store-branch-lifecycle.md §7).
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
 * @param actorUserId - The id of whoever is actually calling this (owner or
 *   employee with can_manage_branches) — used, separately from ownerId, to
 *   also freeze this operation if the ACTOR has their own pending account
 *   deletion, not just the store owner (docs/account-store-branch-lifecycle.md §7, #14).
 * @returns The created branch record
 * @throws Error if a main branch already exists and attempting to create another one.
 *
 * @example
 * const branch = await createBranchService({
 *   name: 'Secondary Branch',
 *   storeId: 'store-123',
 *   isMain: false
 * }, store.ownerId, dbUser.id);
 */
import { AccountType, Prisma } from '@prisma/client';

import { DEFAULT_MAIN_REGISTER_NAME } from '@/features/cash-registers/constants/cash-registers.constants';
import { createCashRegisterData } from '@/features/cash-registers/data/create-cash-register.data';
import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { createBranchData, countStoreBranchesData, getStoreBranchesData } from '@/features/stores/data';
import { branchNameExistsData } from '@/features/stores/data/branch-name-exists.data';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import type { Branch } from '@/features/stores/types/branch';
import type { CreateBranchDataInput } from '@/features/stores/types/data';
import { hasReachedBranchesPerStoreLimit } from '@/features/subscriptions/config';
import { prisma } from '@/lib/prisma';

export async function createBranchService(
    input: CreateBranchDataInput,
    ownerId: string,
    actorUserId: string
): Promise<Branch> {
    return prisma.$transaction(async (tx) => {
        // Lock the store row so a concurrent createBranchService call for the
        // same store waits here instead of racing the checks below.
        await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "stores" WHERE "id" = ${input.storeId} FOR UPDATE`);

        // Re-check deletedAt against this same lock, tx-scoped. The caller
        // (createBranchAction) already checked CLOSED via requireStoreAccessForAction,
        // but that read happens before this transaction opens — a concurrent
        // deleteStoreService/forceCloseAbandonedStoresService call can close the
        // store and archive its branches in between, then release the stores-row
        // lock this transaction is waiting on. Without re-reading deletedAt here,
        // this insert would land an active branch (deletedAt: null) under a store
        // that's already closed — exactly the invariant deleteStoreService's own
        // branch-archival fix exists to protect (docs/account-store-branch-lifecycle.md §2.2, §7).
        const store = await tx.store.findUnique({ where: { id: input.storeId }, select: { deletedAt: true } });
        if (!store || store.deletedAt) {
            throw new Error(STORE_ERROR_MESSAGES.CLOSED);
        }

        // Freezes NEW branches (owner or employee with can_manage_branches)
        // while the store owner's account has a pending deletion — same
        // "freeze what's new, leave what's existing alone" principle as
        // create-pos-order.action.ts, needed here because (unlike creating
        // a store) an employee can trigger this, not just the owner, so the
        // owner's own route gate doesn't cover it. Also freezes it if the
        // ACTOR (not the owner) is the one with a pending deletion — the
        // route gate for that is page-render-only and doesn't protect a
        // direct Server Action call. See
        // docs/account-store-branch-lifecycle.md §3.1 and §7 (#14).
        if (await isStoreOwnerPendingDeletionData(input.storeId, actorUserId, tx)) {
            throw new Error(BRANCH_ERROR_MESSAGES.OWNER_PENDING_DELETION);
        }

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

        // Same name, normalized (trim + case-insensitive), as another active
        // branch of this store — a friendly error ahead of the partial
        // unique index that backstops this at the DB level (docs/branch-create.md #70).
        // Covered by the same store-row lock taken above, so this also
        // serializes against a concurrent create racing on the same name.
        if (await branchNameExistsData(input.storeId, input.name, undefined, tx)) {
            throw new Error(BRANCH_ERROR_MESSAGES.NAME_TAKEN);
        }

        const branch = await createBranchData(input, tx);

        // Its "Caja principal" (cash registers spec §4.2), for every store,
        // with or without the cash registers flag. The store row is already
        // locked FOR UPDATE above and the branch is new in this transaction,
        // so no other session sees it: no branch lock or advisory needed.
        await createCashRegisterData(tx, {
            storeId: branch.storeId,
            branchId: branch.id,
            name: DEFAULT_MAIN_REGISTER_NAME,
        });

        return branch;
    });
}
