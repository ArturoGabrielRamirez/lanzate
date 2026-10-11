import { prisma } from '@/features/core';

export async function markAccountNotificationsReadData(userId: string): Promise<void> {
  await prisma.accountNotification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
}
