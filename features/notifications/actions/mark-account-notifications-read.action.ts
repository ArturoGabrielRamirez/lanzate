'use server';

import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { markAccountNotificationsReadData } from '@/features/notifications/data/mark-account-notifications-read.data';

export async function markAccountNotificationsReadAction(): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    await markAccountNotificationsReadData(dbUser.id);
    return formatSuccess('', null);
  });
}
