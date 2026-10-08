/**
 * Close Conversation Data Function
 *
 * Sets closedAt to the current timestamp on a conversation, marking it
 * as inactive and eligible for eviction after the plan's retention period.
 * Called by the eviction job — not by the chat endpoint.
 *
 * @param conversationId - The ID of the conversation to close
 * @returns The updated AiConversation record
 */
import { prisma } from '@/lib/prisma';

import type { AiConversation } from '@prisma/client';

export async function closeConversationData(
  conversationId: string
): Promise<AiConversation> {
  return prisma.aiConversation.update({
    where: { id: conversationId },
    data: { closedAt: new Date() },
  });
}
