/**
 * Deactivate Store Employees Data
 *
 * Bulk variant of softDeleteStoreEmployeeData, scoped by storeId instead of
 * a single employee id — used when a whole store closes (self-service or
 * force-close of an abandoned store) so active employees don't keep
 * "belonging" to a dead store indefinitely.
 */

import { prisma } from '@/features/core';

import type { Prisma } from '@prisma/client';

export async function deactivateStoreEmployeesByStoreData(
  storeId: string,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const client = tx ?? prisma;

  const { count } = await client.storeEmployee.updateMany({
    where: { storeId, is_active: true },
    data: { is_active: false, fired_at: new Date() },
  });

  return count;
}
