'use server';

/**
 * Get Public Activity Server Action
 *
 * Feeds the profile's Activity tab. Public (visitors have no session), so it trusts nothing
 * from the client but the profile id and the page: who is asking comes from the session, and
 * the service decides what that viewer may read.
 *
 * @param userId - Database ID of the profile being viewed
 * @param page   - 1-based page
 */

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getPublicActivityService } from '@/features/user-profile/services';
import type { PublicActivityFeed } from '@/features/user-profile/types';
import { getOptionalViewerId } from '@/features/user-profile/utils/get-optional-viewer-id';

export async function getPublicActivityAction(userId: string, page: number = 1) {
  return actionWrapper<PublicActivityFeed>(async () => {
    const viewerId = await getOptionalViewerId();

    const feed = await getPublicActivityService({ profileUserId: userId, viewerId, page });
    return formatSuccess('userProfile.success.activityLoaded', feed);
  });
}
