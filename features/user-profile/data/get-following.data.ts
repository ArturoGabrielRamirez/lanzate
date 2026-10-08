/**
 * Get Following Data Function
 *
 * Returns the users that a given user is following with ACCEPTED status.
 * Each entry includes the followed user's avatar, username, and display name
 * so the following drawer can render a user list with links.
 *
 * @param userId - Database ID of the profile owner
 * @returns Array of users being followed with minimal user info
 */

import { prisma } from '@/features/core';
import type { FollowUserEntry } from '@/features/user-profile/types';

export async function getFollowingData(userId: string): Promise<FollowUserEntry[]> {
  const records = await prisma.userFollow.findMany({
    where: {
      followerId: userId,
      status: 'ACCEPTED',
    },
    include: {
      following: {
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

  return records.map((r) => r.following);
}
