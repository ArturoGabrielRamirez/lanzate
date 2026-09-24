/**
 * Get Conversation Messages Data Function
 *
 * Fetches the last N messages for a conversation, ordered chronologically (ASC).
 * Also returns the total message count so the caller can determine if the
 * conversation has reached the soft cap.
 *
 * @param conversationId - The conversation to fetch messages for
 * @param options.limit - Number of most-recent messages to return (default: 15)
 * @param options.softCapLimit - The cap threshold for isAtSoftCap (default: 100)
 * @returns Messages ordered by createdAt ASC, total count, and soft-cap flag
 */
import { prisma } from '@/lib/prisma';

import type { AiMessage } from '@prisma/client';

interface GetConversationMessagesOptions {
  limit?: number;
  softCapLimit?: number;
}

interface GetConversationMessagesResult {
  messages: AiMessage[];
  totalCount: number;
  isAtSoftCap: boolean;
}

export async function getConversationMessagesData(
  conversationId: string,
  options: GetConversationMessagesOptions = {}
): Promise<GetConversationMessagesResult> {
  const { limit = 15, softCapLimit = 100 } = options;

  // Fetch total count and the last N messages in a single transaction
  const [totalCount, recentMessages] = await Promise.all([
    prisma.aiMessage.count({
      where: { conversationId },
    }),
    prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
  ]);

  // findMany with desc + take gives us the N most-recent messages in reverse order.
  // Reverse to restore chronological (ASC) order for the context window.
  const messages = recentMessages.reverse();

  return {
    messages,
    totalCount,
    isAtSoftCap: totalCount >= softCapLimit,
  };
}
