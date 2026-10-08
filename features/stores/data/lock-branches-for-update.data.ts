import { Prisma } from '@prisma/client';

/**
 * Lock Branches For Update Data
 *
 * Takes a row-level `SELECT ... FOR UPDATE` lock on each given branch id,
 * one id at a time, always in ascending sorted order — never in caller-given
 * order. Two concurrent transactions that each archive a branch using the
 * other as transfer destination would otherwise lock the same two rows in
 * opposite order (classic circular wait), which Postgres resolves by killing
 * one transaction with a deadlock error. Locking in a single global order
 * everywhere this is called makes that impossible.
 *
 * Must be called inside the same transaction that later reads/writes these
 * rows — locking outside the transaction that uses the result defeats the
 * purpose.
 */
export async function lockBranchesForUpdate(
    tx: Prisma.TransactionClient,
    branchIds: string[]
): Promise<void> {
    const sortedIds = [...new Set(branchIds)].sort();

    for (const id of sortedIds) {
        await tx.$executeRaw(Prisma.sql`SELECT 1 FROM "branches" WHERE "id" = ${id} FOR UPDATE`);
    }
}
