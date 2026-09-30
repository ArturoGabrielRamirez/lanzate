/**
 * Update Conversation Summary Data Function
 *
 * Persists a generated context summary on an AiConversation record.
 * Called by the route handler after summarizeConversationService returns
 * a successful summary when totalCount exceeds SUMMARIZE_THRESHOLD.
 *
 * @param params.conversationId - The conversation to update
 * @param params.summary - The generated summary text to persist
 */
import { prisma } from '@/lib/prisma';

import type { UpdateConversationSummaryParams } from '@/features/ai-assistant/types/ai-assistant.types';

export async function updateConversationSummaryData(
  { conversationId, summary }: UpdateConversationSummaryParams
): Promise<void> {
  await prisma.aiConversation.update({
    where: { id: conversationId },
    data: { contextSummary: summary },
  });
}
