/**
 * Get User Profile Status Data Function
 *
 * Returns the minimal user record needed by the follow service to determine
 * whether a new follow should be created with ACCEPTED or PENDING status,
 * and whether the target account is anonymized (blocks new follow requests).
 * Also includes the username field for path revalidation in the action layer.
 *
 * @param userId - Database ID of the target user
 * @returns Object with id, username, profileIsPublic, and isAnonymized, or null if the user does not exist
 */

import { prisma } from '@/features/core';

export async function getUserProfileStatusData(
  userId: string,
): Promise<{
  id: string;
  username: string;
  profileIsPublic: boolean;
  isAnonymized: boolean;
} | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, profileIsPublic: true, isAnonymized: true },
  });
}
