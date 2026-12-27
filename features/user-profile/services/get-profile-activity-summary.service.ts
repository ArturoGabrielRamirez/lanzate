/**
 * Get Profile Activity Summary Service
 *
 * The line a profile shows in place of a description nobody wrote: how many reviews, purchases and stores
 * the person has. It is a summary of the activity feed, so it follows the same rule as the feed (see
 * canViewProfileSectionService with the owner's `showActivity` switch): a viewer who may not read the
 * activity gets null, never a number. Returns null too when there is nothing to count.
 *
 * @param input.profileUserId - Database ID of the profile
 * @param input.viewerId      - Database ID of the viewer, or undefined for a visitor without session
 */

import { getProfileActivityAccessData, getPublicActivityCountsData } from '@/features/user-profile/data';
import { canViewProfileSectionService } from '@/features/user-profile/services/can-view-profile-section.service';
import type { ProfileActivitySummary } from '@/features/user-profile/types';

export async function getProfileActivitySummaryService(input: {
  profileUserId: string;
  viewerId?: string;
}): Promise<ProfileActivitySummary | null> {
  const profile = await getProfileActivityAccessData(input.profileUserId);
  if (!profile) return null;

  const allowed = await canViewProfileSectionService({
    profile,
    viewerId: input.viewerId,
    sectionVisible: profile.showActivity,
  });
  if (!allowed) return null;

  const counts = await getPublicActivityCountsData({ userId: profile.id, email: profile.email });
  return counts.reviews + counts.purchases + counts.stores > 0 ? counts : null;
}
