import { prisma } from '@/features/core';
import type { PendingFollowRequest } from '@/features/global/types/follow-request.types';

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
