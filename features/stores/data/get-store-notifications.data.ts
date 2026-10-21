import { prisma } from '@/features/core';
import { getStoreAlertItemsData } from '@/features/stores/data/get-store-alert-items.data';
import type { StoreNotificationsData } from '@/features/stores/types/notifications.types';

export async function getStoreNotificationsData(storeId: string, userId: string): Promise<StoreNotificationsData> {
  const [alertItems, openOrderCount, unreadEventCount, recentEvents] = await Promise.all([
    getStoreAlertItemsData(storeId, userId),
    prisma.order.count({
      where: { storeId, lifecycleStatus: 'OPEN', channel: { not: 'POS' } },
    }),
    prisma.notification.count({
      where: { userId, storeId, readAt: null },
    }),
    prisma.notification.findMany({
      where: { userId, storeId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, type: true, payload: true, storeId: true, createdAt: true, readAt: true },
    }),
  ]);

  return {
    alertItems,
    openOrderCount,
    unreadEventCount,
    recentEvents: recentEvents.map((n) => ({
      id: n.id,
      type: n.type,
      payload: n.payload as Record<string, unknown>,
      storeId: n.storeId,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
    totalCount: alertItems.length + openOrderCount + unreadEventCount,
  };
}
