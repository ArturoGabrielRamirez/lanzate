/**
 * Get Store Invitation by Token Data Function
 *
 * Fetches a StoreInvitation by its unique token, including store and invitedBy relations.
 *
 * @param token - The invitation token from the email link
 * @returns The invitation record with store and inviter data, or null if not found
 */

import { prisma } from '@/features/core';
import type { StoreInvitationWithInviter } from '@/features/employees/types/employee.types';

export async function getStoreInvitationByTokenData(
  token: string,
): Promise<StoreInvitationWithInviter | null> {
  return prisma.storeInvitation.findUnique({
    where: { token },
    include: {
      invitedBy: true,
      store: { select: { name: true, subdomain: true, ownerId: true } },
    },
  });
}
