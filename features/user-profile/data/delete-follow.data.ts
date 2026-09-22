/**
 * Delete Follow Data Function
 *
 * Removes an existing UserFollow record identified by the follower/following pair.
 *
 * @param followerId  - Database ID of the user who is following
 * @param followingId - Database ID of the user being followed
 * @returns The deleted UserFollow record
 *
 * @throws Prisma P2025 when no follow record exists for this pair
 */

import { prisma } from '@/features/core';

import type { UserFollow } from '@prisma/client';


export async function deleteFollowData(
  followerId: string,
  followingId: string,
): Promise<UserFollow> {
  return prisma.userFollow.delete({
    where: {
      followerId_followingId: {
        followerId,
        followingId,
      },
    },
  });
}
