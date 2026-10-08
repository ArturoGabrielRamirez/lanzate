/**
 * Get Store Invitations Data Function
 *
 * Fetches all pending StoreInvitation records for a store, including inviter relations.
 *
 * @param storeId - The store's database ID
 * @returns Array of pending invitations with inviter and store data
 */

import { prisma } from '@/features/core';
import { StoreInvitationStatus } from '@/features/employees/types';
import type { StoreInvitationWithInviter } from '@/features/employees/types/employee.types';


export async function getStoreInvitationsData(
  storeId: string,
): Promise<StoreInvitationWithInviter[]> {
  return prisma.storeInvitation.findMany({
    where: {
      storeId,
      status: StoreInvitationStatus.PENDING,
    },
    include: {
      invitedBy: true,
      store: { select: { name: true, subdomain: true, ownerId: true } },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
}
