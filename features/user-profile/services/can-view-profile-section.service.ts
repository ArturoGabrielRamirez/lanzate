/**
 * Can View Profile Section Service
 *
 * Decides, on the server, whether a viewer may read one section of a profile (activity, likes...).
 * - The owner always can.
 * - Anyone else needs the owner to show that section (`sectionVisible`) AND either a public profile or an
 *   accepted follow.
 *
 * @param input.profile        - Whether the profile is public, and its id
 * @param input.viewerId       - Database ID of the viewer, or undefined for a visitor without session
 * @param input.sectionVisible - The owner's switch for that section (showActivity, showLikedProducts...)
 */

import { getFollowStatusData } from '@/features/user-profile/data';

export async function canViewProfileSectionService(input: {
  profile: { id: string; profileIsPublic: boolean };
  viewerId?: string;
  sectionVisible: boolean;
}): Promise<boolean> {
  const { profile, viewerId, sectionVisible } = input;

  if (viewerId === profile.id) return true;
  if (!sectionVisible) return false;
  if (profile.profileIsPublic) return true;

  const follow = viewerId ? await getFollowStatusData(viewerId, profile.id) : null;
  return follow?.status === 'ACCEPTED';
}
