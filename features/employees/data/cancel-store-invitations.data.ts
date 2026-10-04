/**
 * Cancel Store Invitations Data
 *
 * Bulk variant of cancelStoreInvitationData, scoped by storeId instead of a
 * single invitation id — used when a whole store closes (self-service or
 * force-close of an abandoned store) so pending invitations can't still be
 * accepted into a dead store.
 */

import { prisma } from '@/features/core';
import { StoreInvitationStatus } from '@/features/employees/types';

import type { Prisma } from '@prisma/client';

export async function cancelPendingStoreInvitationsByStoreData(
  storeId: string,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const client = tx ?? prisma;

  const { count } = await client.storeInvitation.updateMany({
    where: { storeId, status: StoreInvitationStatus.PENDING },
    data: { status: StoreInvitationStatus.CANCELLED },
  });

  return count;
}
