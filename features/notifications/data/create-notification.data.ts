import { prisma } from '@/features/core';

import type { Prisma, NotificationType } from '@prisma/client';

export async function createNotificationData(
  userId: string,
  type: NotificationType,
  payload: Record<string, unknown> = {},
  storeId?: string,
): Promise<void> {
  await prisma.notification.create({
    data: { userId, storeId, type, payload: payload as Prisma.InputJsonValue },
  });
}

export async function createNotificationEntriesData(
  userIds: string[],
  type: NotificationType,
  payload: Record<string, unknown>,
  storeId: string,
): Promise<void> {
  if (userIds.length === 0) return;

  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      storeId,
      type,
      payload: payload as Prisma.InputJsonValue,
    })),
  });
}
