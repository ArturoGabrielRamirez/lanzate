/**
 * Upsert WhatsApp Session Data Function
 *
 * Creates a new WhatsApp session or updates the existing one for a
 * (phoneNumber, storeId) pair. Always sets lastMessageAt to the current time.
 *
 * @param input.phoneNumber - The customer's E.164 phone number
 * @param input.storeId - The resolved store ID for this session
 * @returns The created or updated WhatsappSession record
 */

import type { UpsertSessionInput } from '@/features/whatsapp-bot/types/whatsapp.types';
import { prisma } from '@/lib/prisma';

import type { WhatsappSession } from '@prisma/client';

export async function upsertWhatsappSessionData(
  input: UpsertSessionInput
): Promise<WhatsappSession> {
  const { phoneNumber, storeId } = input;
  const now = new Date();

  return prisma.whatsappSession.upsert({
    where: {
      phoneNumber_storeId: { phoneNumber, storeId },
    },
    create: {
      phoneNumber,
      storeId,
      lastMessageAt: now,
    },
    update: {
      lastMessageAt: now,
    },
  });
}
