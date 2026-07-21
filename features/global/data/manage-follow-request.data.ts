'use server';

import { prisma } from '@/features/core';
import type { FollowRequestRecord } from '@/features/global/types/follow-request.types';
import type { UserFollow } from '@prisma/client';

export type { FollowRequestRecord };

export async function getFollowRequestData(followId: string): Promise<FollowRequestRecord | null> {
  return prisma.userFollow.findUnique({
    where: { id: followId },
    select: {
      id: true,
      followingId: true,
      following: { select: { username: true } },
    },
  });
}

export async function acceptFollowRequestData(followId: string): Promise<UserFollow> {
  return prisma.userFollow.update({
    where: { id: followId },
    data: { status: 'ACCEPTED' },
  });
}

export async function rejectFollowRequestData(followId: string): Promise<void> {
  await prisma.userFollow.delete({ where: { id: followId } });
}
