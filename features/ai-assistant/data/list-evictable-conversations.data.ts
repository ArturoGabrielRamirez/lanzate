/**
 * List Evictable Conversations Data Function
 *
 * Returns conversations that are eligible for eviction:
 * - closedAt is not null (the conversation has been closed)
 * - updatedAt is older than now minus the retention period
 *
 * Results are ordered by updatedAt ASC (FIFO) so the oldest conversations
 * are evicted first.
 *
 * @param retentionDays - Number of days to retain closed conversations
 * @returns List of evictable AiConversation records, oldest first
 */
import { prisma } from '@/lib/prisma';

import type { AiConversation } from '@prisma/client';

export async function listEvictableConversationsData(
  retentionDays: number
): Promise<AiConversation[]> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

  return prisma.aiConversation.findMany({
    where: {
      closedAt: { not: null },
      updatedAt: { lt: cutoffDate },
    },
    orderBy: { updatedAt: 'asc' },
  });
}
