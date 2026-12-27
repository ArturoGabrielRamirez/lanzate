import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';

/**
 * Run Expiry Activation Transaction Data
 *
 * Opens the transaction of the activation with initial lots and gives its client to `run`. It waits for
 * branches, the product, variants and stock rows that sales and stock edits hold, so it starts with
 * `SET LOCAL lock_timeout = '10s'` and uses `STOCK_TRANSACTION_OPTIONS` (Prisma's default 5 s would cut
 * it before its own lock wait; behind the pooler the startup lock_timeout is ignored). The service only
 * says what to lock and write, through the `*.data.ts` functions that take this `tx`.
 */
export async function runExpiryActivationTransactionData<T>(
  run: (tx: PrismaTransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;
    return run(tx);
  }, STOCK_TRANSACTION_OPTIONS);
}
