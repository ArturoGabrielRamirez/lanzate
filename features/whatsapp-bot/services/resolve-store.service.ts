/**
 * Resolve Store Service
 *
 * Determines which store a WhatsApp message belongs to.
 * Resolution order:
 *   1. If an existing session exists for this phone number, reuse its store.
 *   2. Otherwise, extract the first subdomain-shaped token from the message text
 *      and look up the matching store.
 *   3. Return null when no store can be determined.
 *
 * @param params.phoneNumber - The sender's E.164 phone number
 * @param params.messageText - The raw message text
 * @returns Store context or null
 */

import { findStoreBySubdomainForBotData } from '@/features/whatsapp-bot/data/find-store-by-subdomain.data';
import { getWhatsappSessionData } from '@/features/whatsapp-bot/data/get-whatsapp-session.data';
import type { ResolveStoreInput, ResolveStoreResult } from '@/features/whatsapp-bot/types/whatsapp.types';

/** Regex for a valid store subdomain token in a message. */
const SUBDOMAIN_REGEX = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;

export async function resolveStoreService(
  params: ResolveStoreInput
): Promise<ResolveStoreResult> {
  const { phoneNumber, messageText } = params;

  // Step 1: Check for an existing session for this phone number
  const session = await getWhatsappSessionData(phoneNumber);
  if (session) {
    const { store } = session;
    return {
      storeId: store.id,
      ownerId: store.ownerId,
      storeName: store.name,
      subdomain: store.subdomain,
    };
  }

  // Step 2: Try to extract subdomain from message text
  // Split on whitespace, find the first token matching the subdomain pattern
  const tokens = messageText.trim().toLowerCase().split(/\s+/);
  const subdomainToken = tokens.find((token) => SUBDOMAIN_REGEX.test(token));

  if (!subdomainToken) return null;

  // Step 3: Look up the store by subdomain
  return findStoreBySubdomainForBotData(subdomainToken);
}
