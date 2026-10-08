import { Prisma } from '@prisma/client';

import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreBranchesData } from '@/features/stores/data';
import { setBranchAsMainData } from '@/features/stores/data/set-branch-as-main.data';
import { prisma } from '@/lib/prisma';

/**
 * Set Main Branch Service
 *
 * Promotes a branch to "main", atomically demoting whichever branch was
 * main before. This is the only supported way to change which branch is
 * main — updateBranchService never touches isMain, precisely so a store
 * can't end up with zero or two main branches via a generic edit.
 *
 * Store access is verified by the caller via requireStoreAccessForAction.
 *
 * Locked by a row lock on `stores` (SELECT ... FOR UPDATE), same pattern as
 * createBranchService/deleteStoreService — a plain tx-scoped SELECT does NOT
 * close the TOCTOU window under Postgres' default READ COMMITTED (a SELECT
 * never waits on another transaction's uncommitted write), so without this
 * lock two concurrent promotions for the same store (two tabs, or owner +
 * employee) could both read the same current main and both commit, leaving
 * two branches with isMain: true (docs/branch-create.md #64). A partial
 * unique index on branches(store_id) WHERE is_main backs this up at the DB
 * level too, in case a future code path reintroduces the same race.
 */
export async function setMainBranchService(
    branchId: string,
    storeId: string
): Promise<void> {
    await prisma.$transaction(async (tx) => {
        await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "stores" WHERE "id" = ${storeId} FOR UPDATE`);

        const branches = await getStoreBranchesData(storeId, tx);
        const branch = branches.find((b) => b.id === branchId);
        if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);

        if (branch.isMain) return;

        const previousMain = branches.find((b) => b.isMain) ?? null;

        await setBranchAsMainData(branchId, previousMain?.id ?? null, tx);
    });
}
