/**
 * Get WhatsApp Session Data Function
 *
 * Finds the most recent WhatsApp session for a given phone number,
 * including the associated store relation for resolving store context.
 * Returns null when no session exists for that phone number.
 *
 * @param phoneNumber - The customer's E.164 phone number as sent by Meta
 * @returns The most recent session with store, or null
 */

import { prisma } from '@/lib/prisma';

import type { Store, WhatsappSession } from '@prisma/client';

export async function getWhatsappSessionData(
  phoneNumber: string
): Promise<(WhatsappSession & { store: Store }) | null> {
  return prisma.whatsappSession.findFirst({
    where: { phoneNumber },
    include: { store: true },
    orderBy: { lastMessageAt: 'desc' },
  });
}
