/**
 * Get Followers Data Function
 *
 * Returns accepted followers for a given user — users who have followed
 * this user and whose follow request has been accepted.
 * Each entry includes the follower's avatar, username, and display name
 * so the followers drawer can render a user list with links.
 *
 * @param userId - Database ID of the profile owner
 * @returns Array of accepted followers with minimal user info
 */

import { prisma } from '@/features/core';
import type { FollowUserEntry } from '@/features/user-profile/types';

export async function getFollowersData(userId: string): Promise<FollowUserEntry[]> {
  const records = await prisma.userFollow.findMany({
    where: {
      followingId: userId,
      status: 'ACCEPTED',
    },
    include: {
      follower: {
        select: {
          id: true,
          username: true,
          displayName: true,
          avatarUrl: true,
          isAnonymized: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return records.map((r) => r.follower);
}
