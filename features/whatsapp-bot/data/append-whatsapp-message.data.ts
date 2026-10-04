/**
 * Append WhatsApp Message Data Function
 *
 * Inserts a new message record into a WhatsApp session.
 * waMessageId is only set for inbound USER messages (Meta-assigned ID).
 * ASSISTANT messages leave waMessageId null.
 *
 * @param input.sessionId - The session this message belongs to
 * @param input.role - USER or ASSISTANT
 * @param input.content - The message text
 * @param input.waMessageId - Optional WhatsApp message ID (inbound only)
 * @returns The newly created WhatsappMessage record
 */

import type { AppendWhatsappMessageInput } from '@/features/whatsapp-bot/types/whatsapp.types';
import { prisma } from '@/lib/prisma';

import type { WhatsappMessage } from '@prisma/client';

export async function appendWhatsappMessageData(
  input: AppendWhatsappMessageInput
): Promise<WhatsappMessage> {
  const { sessionId, role, content, waMessageId } = input;

  return prisma.whatsappMessage.create({
    data: {
      sessionId,
      role,
      content,
      waMessageId: waMessageId ?? null,
    },
  });
}
