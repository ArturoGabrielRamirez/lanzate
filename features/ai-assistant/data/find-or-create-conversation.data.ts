/**
 * Find or Create Conversation Data Function
 *
 * Finds an existing open (not closed) AI conversation for a given (userId, storeId) pair.
 * If no open conversation exists, creates a new one.
 * Only one open conversation per (user, store) is expected at any time.
 *
 * @param userId - The ID of the user owning the conversation
 * @param storeId - The ID of the store context for the conversation
 * @returns The existing open conversation or a newly created one
 */
import { prisma } from '@/lib/prisma';

import type { AiConversation } from '@prisma/client';

export async function findOrCreateConversationData(
  userId: string,
  storeId: string
): Promise<AiConversation> {
  // Look for an existing open conversation (closedAt is null means it's open)
  const existing = await prisma.aiConversation.findFirst({
    where: {
      userId,
      storeId,
      closedAt: null,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existing) {
    return existing;
  }

  // No open conversation found — create a new one
  return prisma.aiConversation.create({
    data: {
      userId,
      storeId,
    },
  });
}
