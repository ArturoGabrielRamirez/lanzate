'use server';

import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getNotificationsPageData } from '@/features/notifications/data/get-notifications-page.data';
import type { GetNotificationsPageParams, NotificationsPage } from '@/features/notifications/types/notification.types';

export async function getNotificationsPageAction(
  params: GetNotificationsPageParams,
): Promise<ServerResponse<NotificationsPage>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const result = await getNotificationsPageData(dbUser.id, params);
    return formatSuccess('', result);
  });
}
