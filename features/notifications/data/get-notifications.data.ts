import { prisma } from '@/features/core';
import type { NotificationsData } from '@/features/notifications/types/notification.types';

export async function getNotificationsData(userId: string): Promise<NotificationsData> {
  const [unreadCount, items] = await Promise.all([
    prisma.notification.count({
      where: { userId, readAt: null },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, type: true, payload: true, storeId: true, createdAt: true, readAt: true },
    }),
  ]);

  return {
    unreadCount,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      payload: n.payload as Record<string, unknown>,
      storeId: n.storeId,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  };
}
