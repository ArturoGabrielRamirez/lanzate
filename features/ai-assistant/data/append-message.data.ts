/**
 * Append Message Data Function
 *
 * Inserts a single AiMessage record into the database.
 * Used for both user and assistant turns.
 * Messages are append-only and are never individually deleted.
 *
 * @param input.conversationId - The conversation this message belongs to
 * @param input.role - The role of the message author (USER | ASSISTANT | TOOL)
 * @param input.content - The text content of the message
 * @param input.imageUrls - Optional array of Supabase image URL references
 * @returns The created AiMessage record
 */
import { prisma } from '@/lib/prisma';

import type { AiMessage, AiMessageRole } from '@prisma/client';

interface AppendMessageInput {
  conversationId: string;
  role: AiMessageRole;
  content: string;
  imageUrls?: string[];
}

export async function appendMessageData(
  input: AppendMessageInput
): Promise<AiMessage> {
  const { conversationId, role, content, imageUrls = [] } = input;

  return prisma.aiMessage.create({
    data: {
      conversationId,
      role,
      content,
      imageUrls,
    },
  });
}
