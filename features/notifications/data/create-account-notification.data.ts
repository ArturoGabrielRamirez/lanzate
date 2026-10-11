import { prisma } from '@/features/core';

import type { AccountNotificationType } from '@prisma/client';


export async function createAccountNotificationData(
  userId: string,
  type: AccountNotificationType,
  payload: Record<string, unknown> = {},
): Promise<void> {
  await prisma.accountNotification.create({
    data: { userId, type, payload },
  });
}
