/**
 * Get Profile Follow List Service
 *
 * The accepted followers, or the accounts followed, of a profile. Who may read the list is decided here, on
 * the server, from the viewer's session (see canViewProfileSectionService): the owner always; anyone else
 * needs a public profile or an accepted follow. A private profile gives a visitor an empty list, not its
 * people. (There is no switch to hide only the lists, so the profile's own privacy is the rule.)
 *
 * @param input.profileUserId - Database ID of the profile
 * @param input.viewerId      - Database ID of the viewer, or undefined for a visitor without session
 * @param input.direction     - 'followers' (who follows the profile) or 'following' (who it follows)
 */

import { getFollowersData, getFollowingData, getProfileActivityAccessData } from '@/features/user-profile/data';
import { canViewProfileSectionService } from '@/features/user-profile/services/can-view-profile-section.service';
import type { FollowUserEntry } from '@/features/user-profile/types';

export async function getProfileFollowListService(input: {
  profileUserId: string;
  viewerId?: string;
  direction: 'followers' | 'following';
}): Promise<FollowUserEntry[]> {
  const profile = await getProfileActivityAccessData(input.profileUserId);
  if (!profile) return [];

  const allowed = await canViewProfileSectionService({ profile, viewerId: input.viewerId, sectionVisible: true });
  if (!allowed) return [];

  return input.direction === 'followers' ? getFollowersData(profile.id) : getFollowingData(profile.id);
}
