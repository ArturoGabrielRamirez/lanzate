/**
 * Get Profile Activity Access Data Function
 *
 * The fields that decide who may read a profile's activity: whether the profile is public,
 * whether its owner shows activity, and the email that links POS purchases to the account.
 * Returns null for unknown or anonymized accounts.
 *
 * @param userId - Database ID of the profile
 */

import { prisma } from '@/features/core';

export async function getProfileActivityAccessData(userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, isAnonymized: false },
    select: { id: true, email: true, profileIsPublic: true, showActivity: true, showLikedProducts: true },
  });
}
