import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { prisma } from '@/lib/prisma';

/**
 * Opens the transaction of a cash-registers lifecycle path that runs outside
 * `features/cash-registers` and `features/sales` (the per-shift closes of the
 * abandoned-store cron, cajas spec §4.0 and §4.12) and gives its client to
 * `run`.
 *
 * Starts with `SET LOCAL lock_timeout = '10s'` and uses
 * `STOCK_TRANSACTION_OPTIONS`, as §4.0 asks of every transaction of its lock
 * table. Same shape as `runEmployeeLifecycleTransactionData`: the service
 * only says what to lock and write, opening the transaction is the data
 * layer's job.
 */
export async function runCashLifecycleTransactionData<T>(run: (tx: PrismaTransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;
    return run(tx);
  }, STOCK_TRANSACTION_OPTIONS);
}
