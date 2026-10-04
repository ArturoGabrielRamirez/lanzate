/**
 * WhatsApp Bot Feature Types
 *
 * Centralized type definitions for the Navi WhatsApp bot feature.
 * All types are exported from this file and re-exported from the types index.
 */

import type { QuotaStatus } from '@/features/ai-assistant/types/ai-assistant.types';

import type { AiMessageRole, WhatsappMessage, WhatsappSession, Store } from '@prisma/client';

// ---------------------------------------------------------------------------
// Webhook Payload Types (from Meta)
// ---------------------------------------------------------------------------

/**
 * Shape of the POST body sent by Meta to the webhook endpoint.
 * Only the fields relevant to text message processing are typed here.
 */
export interface WhatsappWebhookPayload {
  object: string;
  entry: WhatsappEntry[];
}

export interface WhatsappEntry {
  id: string;
  changes: WhatsappChange[];
}

export interface WhatsappChange {
  value: WhatsappChangeValue;
  field: string;
}

export interface WhatsappChangeValue {
  messaging_product: string;
  metadata?: {
    display_phone_number: string;
    phone_number_id: string;
  };
  contacts?: Array<{
    profile: { name: string };
    wa_id: string;
  }>;
  messages?: WhatsappInboundMessage[];
  statuses?: WhatsappStatus[];
}

export interface WhatsappInboundMessage {
  from: string;
  id: string;
  timestamp: string;
  type: string;
  text?: {
    body: string;
  };
}

export interface WhatsappStatus {
  id: string;
  status: string;
  timestamp: string;
  recipient_id: string;
}

// ---------------------------------------------------------------------------
// Extracted / Processed Types
// ---------------------------------------------------------------------------

/**
 * Fields extracted from a parsed inbound WhatsApp text message.
 */
export interface IncomingWhatsappMessage {
  from: string;
  text: string;
  waMessageId: string;
}

/**
 * Parameters for the WhatsApp API send service.
 */
export interface SendWhatsappMessageParams {
  to: string;
  text: string;
}

/**
 * Result of resolving a store from a WhatsApp session or message text.
 * Null when no store could be matched.
 */
export type ResolveStoreResult = {
  storeId: string;
  ownerId: string;
  storeName: string;
  subdomain: string;
} | null;

/**
 * A WhatsApp session with its last N messages loaded for prompt history.
 */
export interface WhatsappSessionWithMessages {
  session: WhatsappSession & { store: Store };
  messages: WhatsappMessage[];
}

// ---------------------------------------------------------------------------
// Service / Data Input Types
// ---------------------------------------------------------------------------

export interface UpsertSessionInput {
  phoneNumber: string;
  storeId: string;
}

export interface AppendWhatsappMessageInput {
  sessionId: string;
  role: AiMessageRole;
  content: string;
  waMessageId?: string | null;
}

export interface ResolveStoreInput {
  phoneNumber: string;
  messageText: string;
}

export interface BuildWhatsappPromptParams {
  storeName: string;
  storeId: string;
}

// ---------------------------------------------------------------------------
// Component Props
// ---------------------------------------------------------------------------

export interface WhatsappConnectCardProps {
  storeSubdomain: string;
  quotaStatus: QuotaStatus | null;
}
