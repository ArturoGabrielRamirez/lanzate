import { prisma } from '@/features/core';
import type { AccountNotificationsData } from '@/features/notifications/types/account-notification.types';

export async function getAccountNotificationsData(userId: string): Promise<AccountNotificationsData> {
  const [unreadCount, items] = await Promise.all([
    prisma.accountNotification.count({
      where: { userId, readAt: null },
    }),
    prisma.accountNotification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, type: true, payload: true, createdAt: true, readAt: true },
    }),
  ]);

  return {
    unreadCount,
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      payload: n.payload as Record<string, unknown>,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  };
}
