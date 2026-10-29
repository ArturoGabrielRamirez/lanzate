import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Lock Order For Update Data
 *
 * Takes a row lock on the order (`SELECT … FOR UPDATE`) for the rest of the
 * transaction. Concurrent writers that check a balance before writing (refunds)
 * call it first, so the second one waits for the first to commit and then reads
 * the updated balance instead of a stale snapshot.
 *
 * Must be called inside a prisma.$transaction.
 */
export async function lockOrderForUpdateData(tx: PrismaTransactionClient, orderId: string): Promise<void> {
  await tx.$executeRaw(Prisma.sql`SELECT 1 FROM orders WHERE id = ${orderId} FOR UPDATE`)
}
