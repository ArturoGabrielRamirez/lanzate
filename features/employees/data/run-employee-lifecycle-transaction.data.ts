import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';

import type { Prisma } from '@prisma/client';

/**
 * Opens the transaction of an employee lifecycle path (removing, leaving, editing permissions and accepting an
 * invitation, cajas spec §4.0 and §4.12) and gives its client to `run`.
 *
 * Every one of these transactions starts with `SET LOCAL lock_timeout = '10s'` and uses
 * `STOCK_TRANSACTION_OPTIONS`: they can wait for the store, the employee row or a shift that another path holds,
 * and the default 5 s of Prisma would cut them before their own lock wait. The services only say what to lock and
 * write (through the `*.data.ts` functions that take this `tx`); opening the transaction is the data layer's job.
 */
export async function runEmployeeLifecycleTransactionData<T>(
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;
    return run(tx);
  }, STOCK_TRANSACTION_OPTIONS);
}
