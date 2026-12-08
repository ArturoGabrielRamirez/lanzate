/**
 * Get Public Profile Data Function
 *
 * Single query that retrieves a user's public profile by username, including:
 * - Accepted follower and following counts
 * - Total product like count
 * - The current viewer's follow record (to derive follow button state)
 *
 * Returns null when the username does not exist.
 *
 * @param username - The unique username to look up
 * @param viewerId - Optional database user ID of the currently authenticated viewer
 * @returns Profile data with counts and viewer follow record, or null if not found
 *
 * @example
 * const result = await getPublicProfileData('alice', currentUserId);
 * if (!result) notFound();
 * const { user, viewerFollow } = result;
 */

import { prisma } from '@/features/core';
import type { GetPublicProfileDataResult } from '@/features/user-profile/types';

export async function getPublicProfileData(
  username: string,
  viewerId?: string,
): Promise<GetPublicProfileDataResult | null> {
  const user = await prisma.user.findUnique({
    where: { username },
    include: {
      _count: {
        select: {
          followedBy: { where: { status: 'ACCEPTED' } },
          following: { where: { status: 'ACCEPTED' } },
          productLikes: true,
          storeLikes: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  // Resolve the viewer's follow record in the same round trip when possible.
  // Only execute when a viewer ID is provided and the viewer is not the profile owner.
  const viewerFollow =
    viewerId && viewerId !== user.id
      ? await prisma.userFollow.findUnique({
          where: {
            followerId_followingId: {
              followerId: viewerId,
              followingId: user.id,
            },
          },
        })
      : null;

  return { user, viewerFollow };
}
