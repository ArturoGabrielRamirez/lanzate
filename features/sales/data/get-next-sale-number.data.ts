import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Get Next Sale Number Data
 *
 * Takes the store's next sale number INSIDE the sale's transaction (M31).
 * A transaction-scoped advisory lock on the store makes concurrent sales of
 * the same store take their number one at a time: the second waits until the
 * first commits or rolls back, then reads the max again (Read Committed — each
 * statement sees what committed before it) and gets the next one. No gaps: a
 * rolled-back sale releases the lock without having used its number.
 *
 * Sales of other stores never wait (a hash collision between two stores only
 * makes them wait on each other, never breaks numbering). The wait is bounded
 * by the transaction's lock_timeout.
 *
 * Call it as late as possible in the transaction — the lock is held until
 * commit — and before any variant row lock, so every sale takes its locks in
 * the same order (store row → branches FOR KEY SHARE → this lock → variants)
 * and two sales can't deadlock on each other.
 *
 * @param tx - The sale's transaction
 * @param storeId - The ID of the store
 * @returns Next sale number to use (1 for a store without orders)
 */
export async function getNextSaleNumberData(tx: PrismaTransactionClient, storeId: string): Promise<number> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`sale_number:${storeId}`}, 0))`

  const last = await tx.order.findFirst({
    where: { storeId },
    orderBy: { saleNumber: 'desc' },
    select: { saleNumber: true },
  })

  return (last?.saleNumber ?? 0) + 1
}
