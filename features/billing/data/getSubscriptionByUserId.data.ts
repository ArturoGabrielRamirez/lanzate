import { prisma } from '@/lib/prisma';

import type { Subscription } from '@prisma/client';

export async function getSubscriptionByUserIdData(
  userId: string
): Promise<Subscription | null> {
  return prisma.subscription.findFirst({
    where: { userId },
  });
}
