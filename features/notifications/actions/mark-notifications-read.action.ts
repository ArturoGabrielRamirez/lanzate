'use server';

import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { markNotificationsReadData } from '@/features/notifications/data/mark-notifications-read.data';

export async function markNotificationsReadAction(): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    await markNotificationsReadData(dbUser.id);
    return formatSuccess('', null);
  });
}
