/**
 * Get Follow List Data Function
 *
 * One page of the accepted followers of a user ('followers': who follows them) or of the accounts they
 * follow ('following'), newest first, plus the total. Each entry carries the minimum the dialog needs to
 * draw a row with a link (avatar, username, display name, and whether the account was anonymized).
 *
 * It reads one row more than `take`, so the service knows whether there is a next page without a second
 * query; the id breaks ties between follows made in the same instant, so pages never repeat or skip.
 *
 * @param userId - Database ID of the profile owner
 * @param page   - Which list, the rows to skip and the rows per page
 */

import { prisma } from '@/features/core';
import type { FollowUserEntry } from '@/features/user-profile/types';

const PERSON = { id: true, username: true, displayName: true, avatarUrl: true, isAnonymized: true } as const;

export async function getFollowListData(
  userId: string,
  page: { direction: 'followers' | 'following'; skip: number; take: number },
): Promise<{ rows: FollowUserEntry[]; total: number }> {
  const { direction, skip, take } = page;
  const order = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

  if (direction === 'followers') {
    const where = { followingId: userId, status: 'ACCEPTED' as const };
    const [records, total] = await Promise.all([
      prisma.userFollow.findMany({ where, orderBy: order, skip, take: take + 1, select: { follower: { select: PERSON } } }),
      prisma.userFollow.count({ where }),
    ]);
    return { rows: records.map((r) => r.follower), total };
  }

  const where = { followerId: userId, status: 'ACCEPTED' as const };
  const [records, total] = await Promise.all([
    prisma.userFollow.findMany({ where, orderBy: order, skip, take: take + 1, select: { following: { select: PERSON } } }),
    prisma.userFollow.count({ where }),
  ]);
  return { rows: records.map((r) => r.following), total };
}
