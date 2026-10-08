/**
 * WhatsApp API Service
 *
 * Sends a text message to a WhatsApp number via the Meta Cloud API.
 * Truncates messages that exceed the 4096-character WhatsApp limit.
 * Throws on non-2xx responses so the caller can catch and log errors
 * without crashing the webhook handler.
 *
 * @param params.to - The recipient's E.164 phone number
 * @param params.text - The message text to send
 */

import { WHATSAPP_TEXT_MAX_LENGTH } from '@/features/whatsapp-bot/constants/whatsapp.constants';
import type { SendWhatsappMessageParams } from '@/features/whatsapp-bot/types/whatsapp.types';

export async function sendWhatsappMessage(
  params: SendWhatsappMessageParams
): Promise<void> {
  const { to, text } = params;

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    throw new Error(
      'WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN must be set'
    );
  }

  // Truncate to WhatsApp's hard character limit before sending
  const truncatedText = text.length > WHATSAPP_TEXT_MAX_LENGTH
    ? text.slice(0, WHATSAPP_TEXT_MAX_LENGTH)
    : text;

  const url = `https://graph.facebook.com/v17.0/${phoneNumberId}/messages`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: truncatedText },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => 'unknown');
    throw new Error(
      `WhatsApp API error ${response.status}: ${errorBody}`
    );
  }
}
