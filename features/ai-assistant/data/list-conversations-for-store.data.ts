/**
 * List Conversations For Store Data Function
 *
 * Fetches the most recent AiConversation rows for a given store, ordered by
 * creation date descending, and attaches a short preview from the first message
 * of each conversation.
 *
 * @param params.storeId  - The store whose conversations to list
 * @param params.limit    - Maximum number of conversations to return (default 20)
 * @returns               Array of ConversationListItem sorted newest-first
 */

import type { ConversationListItem } from '@/features/ai-assistant/types/ai-assistant.types';
import { prisma } from '@/lib/prisma';

const PREVIEW_MAX_LENGTH = 80;

interface ListConversationsForStoreParams {
  storeId: string;
  limit?: number;
}

export async function listConversationsForStore(
  params: ListConversationsForStoreParams
): Promise<ConversationListItem[]> {
  const { storeId, limit = 20 } = params;

  // Fetch the most recent conversations for the store
  const conversations = await prisma.aiConversation.findMany({
    where: { storeId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  // Fetch the first message of each conversation in parallel
  const firstMessages = await Promise.all(
    conversations.map((c) =>
      prisma.aiMessage.findFirst({
        where: { conversationId: c.id },
        orderBy: { createdAt: 'asc' },
      })
    )
  );

  // Build the ConversationListItem array with truncated previews
  return conversations.map((conversation, index) => {
    const firstMessage = firstMessages[index];
    const rawContent = firstMessage?.content ?? '';
    const preview =
      rawContent.length > PREVIEW_MAX_LENGTH
        ? rawContent.slice(0, PREVIEW_MAX_LENGTH)
        : rawContent;

    return {
      id: conversation.id,
      closedAt: conversation.closedAt,
      createdAt: conversation.createdAt,
      preview,
    };
  });
}
