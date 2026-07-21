/**
 * Get Pending Follow Requests Data Function
 *
 * Returns all PENDING UserFollow records where the given user is the `followingId`
 * (i.e. they are the profile owner receiving the requests). Each record includes
 * the requester's username and avatar for display in the NotificationBell.
 *
 * @param userId - Database ID of the user who owns the profile (receives requests)
 * @returns Array of pending follow records with requester info
 *
 * @example
 * const requests = await getPendingFollowRequestsData(dbUser.id);
 * // requests[0].follower.username, requests[0].follower.avatarUrl
 */

import { prisma } from '@/features/core';

export interface PendingFollowRequest {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: Date;
  follower: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export async function getPendingFollowRequestsData(
  userId: string,
): Promise<PendingFollowRequest[]> {
  return prisma.userFollow.findMany({
    where: {
      followingId: userId,
      status: 'PENDING',
    },
    select: {
      id: true,
      followerId: true,
      followingId: true,
      createdAt: true,
      follower: {
        select: {
          id: true,
          username: true,
          avatarUrl: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}
