/**
 * Find Conversation For User Data Function
 *
 * Looks up a conversation by id restricted to its owner. Returns null when the
 * conversation does not exist or belongs to someone else, so callers cannot
 * tell the two cases apart.
 *
 * @param conversationId - The conversation to look up
 * @param userId         - The database user that must own it
 * @returns The conversation id and store id, or null
 */

import { prisma } from '@/lib/prisma';

export async function findConversationForUserData(
  conversationId: string,
  userId: string
): Promise<{ id: string; storeId: string } | null> {
  return prisma.aiConversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true, storeId: true },
  });
}
