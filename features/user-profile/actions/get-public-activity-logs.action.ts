'use server';

/**
 * Get Public Activity Logs Server Action
 *
 * Fetches paginated activity logs for the public profile Activity tab.
 * Unlike getActivityLogsAction (which requires auth and is scoped to stores),
 * this action is publicly accessible and scoped to a user's activity.
 *
 * The visibilityScope parameter controls which action types are returned:
 *   - 'owner'  → all action types (full history for the profile owner)
 *   - 'public' → only social/purchase types (for non-owner viewers)
 *
 * @param userId         - Database ID of the profile being viewed
 * @param visibilityScope - 'owner' or 'public'
 * @param page           - 1-based page number
 * @param pageSize       - Number of entries per page
 */

import { getActivityLogsData } from '@/features/activity-log/data';
import type { GetActivityLogsResult } from '@/features/activity-log/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function getPublicActivityLogsAction(
  userId: string,
  visibilityScope: 'owner' | 'public',
  page: number = 1,
  pageSize: number = 10,
) {
  return actionWrapper<GetActivityLogsResult>(async () => {
    const result = await getActivityLogsData({
      userId,
      visibilityScope,
      page,
      pageSize,
    });
    return formatSuccess('userProfile.success.activityLoaded', result);
  });
}
