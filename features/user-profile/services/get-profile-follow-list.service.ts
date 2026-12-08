/**
 * Get Profile Follow List Service
 *
 * One page of the accepted followers, or of the accounts followed, of a profile, with the total. Who may
 * read the list is decided here, on the server, from the viewer's session (see canViewProfileSectionService):
 * the owner always; anyone else needs a public profile or an accepted follow. A private profile gives a
 * visitor an empty page, not its people. (There is no switch to hide only the lists, so the profile's own
 * privacy is the rule.)
 *
 * @param input.profileUserId - Database ID of the profile
 * @param input.viewerId      - Database ID of the viewer, or undefined for a visitor without session
 * @param input.direction     - 'followers' (who follows the profile) or 'following' (who it follows)
 * @param input.page          - 1-based page
 * @param input.limit         - Rows per page (the action keeps it within PUBLIC_FOLLOW_LIST_MAX_PAGE_SIZE)
 */

import { getFollowListData, getProfileActivityAccessData } from '@/features/user-profile/data';
import { canViewProfileSectionService } from '@/features/user-profile/services/can-view-profile-section.service';
import type { FollowListDirection, FollowListPage } from '@/features/user-profile/types';

const NOTHING: FollowListPage = { entries: [], hasMore: false, total: 0 };

export async function getProfileFollowListService(input: {
  profileUserId: string;
  viewerId?: string;
  direction: FollowListDirection;
  page: number;
  limit: number;
}): Promise<FollowListPage> {
  const page = Math.max(1, Math.floor(input.page) || 1);
  const limit = Math.max(1, Math.floor(input.limit) || 1);

  const profile = await getProfileActivityAccessData(input.profileUserId);
  if (!profile) return NOTHING;

  const allowed = await canViewProfileSectionService({ profile, viewerId: input.viewerId, sectionVisible: true });
  if (!allowed) return NOTHING;

  const { rows, total } = await getFollowListData(profile.id, {
    direction: input.direction,
    skip: (page - 1) * limit,
    take: limit,
  });

  return { entries: rows.slice(0, limit), hasMore: rows.length > limit, total };
}
