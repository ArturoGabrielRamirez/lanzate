import { prisma } from '@/features/core';
import type { GetNotificationsPageParams, NotificationsPage } from '@/features/notifications/types/notification.types';

import type { Prisma } from '@prisma/client';

export async function getNotificationsPageData(
  userId: string,
  { page, pageSize, category }: GetNotificationsPageParams,
): Promise<NotificationsPage> {
  const where: Prisma.NotificationWhereInput = {
    userId,
    ...(category === 'account' ? { storeId: null } : {}),
    ...(category === 'operational' ? { storeId: { not: null } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, type: true, payload: true, storeId: true, createdAt: true, readAt: true },
    }),
  ]);

  return {
    total,
    entries: items.map((n) => ({
      id: n.id,
      type: n.type,
      payload: n.payload as Record<string, unknown>,
      storeId: n.storeId,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  };
}
