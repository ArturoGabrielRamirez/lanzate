/**
 * Count Store Employees Data Function
 *
 * Counts active StoreEmployee records plus PENDING StoreInvitation records
 * for limit enforcement. This combined count prevents circumventing limits
 * via simultaneous pending invites.
 *
 * @param storeId - The store's database ID
 * @returns Combined count of active employees and pending invitations
 */

import { prisma } from '@/features/core';

import { StoreInvitationStatus } from '@/features/employees/types';

export async function countStoreEmployeesData(storeId: string): Promise<number> {
  const [activeCount, pendingCount] = await Promise.all([
    prisma.storeEmployee.count({
      where: {
        storeId,
        is_active: true,
      },
    }),
    prisma.storeInvitation.count({
      where: {
        storeId,
        status: StoreInvitationStatus.PENDING,
      },
    }),
  ]);

  return activeCount + pendingCount;
}
