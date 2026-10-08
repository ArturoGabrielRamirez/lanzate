/**
 * Delete Conversation Data Function
 *
 * Hard-deletes a conversation and all its messages.
 * Messages are removed via Prisma's cascade delete (defined in the schema).
 * This function is called by the eviction job only — never by the chat endpoint.
 *
 * @param conversationId - The ID of the conversation to permanently delete
 */
import { prisma } from '@/lib/prisma';

export async function deleteConversationData(
  conversationId: string
): Promise<void> {
  await prisma.aiConversation.delete({
    where: { id: conversationId },
  });
}
