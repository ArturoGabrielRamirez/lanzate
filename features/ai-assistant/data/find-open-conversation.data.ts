import { prisma } from '@/lib/prisma';

export async function findOpenConversationData(
  userId: string,
  storeId: string
): Promise<{ id: string } | null> {
  return prisma.aiConversation.findFirst({
    where: { userId, storeId, closedAt: null },
    select: { id: true },
  });
}
