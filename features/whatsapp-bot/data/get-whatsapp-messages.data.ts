/**
 * Get WhatsApp Messages Data Function
 *
 * Returns the last `limit` messages for a given WhatsApp session,
 * ordered by createdAt ascending so the most-recent messages are last
 * (ready to pass as conversation history to the AI model).
 *
 * @param sessionId - The WhatsApp session ID
 * @param limit - Maximum number of messages to return
 * @returns Array of WhatsappMessage records ordered chronologically
 */

import { prisma } from '@/lib/prisma';

import type { WhatsappMessage } from '@prisma/client';

export async function getWhatsappMessagesData(
  sessionId: string,
  limit: number
): Promise<WhatsappMessage[]> {
  // Fetch the last `limit` messages ordered by descending createdAt,
  // then reverse in memory so the array is ascending (oldest first).
  const messages = await prisma.whatsappMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  return messages.reverse();
}
