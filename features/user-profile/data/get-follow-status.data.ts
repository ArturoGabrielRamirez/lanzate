/**
 * Get Follow Status Data Function
 *
 * Returns the existing UserFollow record for the given follower/following pair,
 * or null if no such record exists. Used to check current follow state before
 * performing follow/unfollow operations.
 *
 * @param followerId  - Database ID of the user who is following
 * @param followingId - Database ID of the user being followed
 * @returns The existing UserFollow record, or null
 */

import { prisma } from '@/features/core';

import type { UserFollow } from '@prisma/client';


export async function getFollowStatusData(
  followerId: string,
  followingId: string,
): Promise<UserFollow | null> {
  return prisma.userFollow.findUnique({
    where: {
      followerId_followingId: {
        followerId,
        followingId,
      },
    },
  });
}
