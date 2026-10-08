/**
 * Create Follow Data Function
 *
 * Inserts a new UserFollow record.
 * The caller (service layer) is responsible for determining the correct status
 * based on the target user's profileIsPublic flag.
 *
 * @param followerId  - Database ID of the user who is following
 * @param followingId - Database ID of the user being followed
 * @param status      - 'ACCEPTED' for public profiles, 'PENDING' for private profiles
 * @returns The created UserFollow record
 *
 * @throws Prisma P2002 when a follow record already exists for this pair
 */


import { prisma } from '@/features/core';
import type { FollowStatus } from '@/features/user-profile/types';

import type { UserFollow } from '@prisma/client';

export async function createFollowData(
  followerId: string,
  followingId: string,
  status: FollowStatus,
): Promise<UserFollow> {
  return prisma.userFollow.create({
    data: {
      followerId,
      followingId,
      status,
    },
  });
}
