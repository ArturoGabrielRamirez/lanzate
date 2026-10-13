/**
 * WhatsApp Webhook Route Handler
 *
 * GET  /api/whatsapp/webhook — Meta verification challenge
 * POST /api/whatsapp/webhook — Incoming WhatsApp messages
 *
 * GET flow:
 *   Meta sends hub.mode, hub.verify_token, hub.challenge as query params.
 *   Return hub.challenge as plain text when the token matches.
 *
 * POST flow:
 *   1. Read raw body before any parsing (required for HMAC verification)
 *   2. Verify X-Hub-Signature-256 header — reject with 403 if invalid
 *   3. Return 200 immediately (Meta retries on non-2xx)
 *   4. Fire-and-forget: process the message payload asynchronously
 *
 * Only text messages (type === 'text') are processed.
 * Status updates, reactions, and media are silently ignored.
 */

import { google } from '@ai-sdk/google';
import { generateText, stepCountIs } from 'ai';

import { incrementCallsUsedData } from '@/features/ai-assistant/data/increment-calls-used.data';
import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import { trackTokenUsageService } from '@/features/ai-assistant/services/track-token-usage.service';
import { getSubscriptionByUserIdData } from '@/features/billing/data/getSubscriptionByUserId.data';
import { MAX_HISTORY_MESSAGES, ONBOARDING_MESSAGE, QUOTA_EXCEEDED_MESSAGE } from '@/features/whatsapp-bot/constants/whatsapp.constants';
import { appendWhatsappMessageData } from '@/features/whatsapp-bot/data/append-whatsapp-message.data';
import { getWhatsappMessagesData } from '@/features/whatsapp-bot/data/get-whatsapp-messages.data';
import { upsertWhatsappSessionData } from '@/features/whatsapp-bot/data/upsert-whatsapp-session.data';
import { buildWhatsappSystemPromptService } from '@/features/whatsapp-bot/services/build-whatsapp-system-prompt.service';
import { resolveStoreService } from '@/features/whatsapp-bot/services/resolve-store.service';
import { verifyWhatsappSignature } from '@/features/whatsapp-bot/services/verify-whatsapp-signature.service';
import { sendWhatsappMessage } from '@/features/whatsapp-bot/services/whatsapp-api.service';
import { buildWhatsappReadTools } from '@/features/whatsapp-bot/services/whatsapp-tools.service';
import type { WhatsappWebhookPayload } from '@/features/whatsapp-bot/types/whatsapp.types';
import { prisma } from '@/lib/prisma';

import type { AiMessageRole } from '@prisma/client';

// ---------------------------------------------------------------------------
// GET — Meta verification challenge
// ---------------------------------------------------------------------------

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken && challenge) {
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return new Response('Forbidden', { status: 403 });
}

// ---------------------------------------------------------------------------
// POST — Incoming messages
// ---------------------------------------------------------------------------

export async function POST(request: Request): Promise<Response> {
  // 1. Read raw body BEFORE any parsing — required for HMAC verification
  const rawBody = await request.text();

  // 2. Verify the request signature
  const signatureHeader = request.headers.get('x-hub-signature-256');
  if (!verifyWhatsappSignature(rawBody, signatureHeader)) {
    return new Response('Forbidden', { status: 403 });
  }

  // 3. Parse the payload (after signature verification)
  let payload: WhatsappWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WhatsappWebhookPayload;
  } catch {
    // Malformed JSON — still return 200 to avoid Meta retries
    return new Response('OK', { status: 200 });
  }

  // 4. Return 200 immediately — fire-and-forget async processing
  processIncomingWhatsappMessage(payload).catch((err: unknown) => {
    console.error('[WhatsApp webhook] processIncomingWhatsappMessage error:', err);
  });

  return new Response('OK', { status: 200 });
}

// ---------------------------------------------------------------------------
// Async message processor (fire-and-forget)
// ---------------------------------------------------------------------------

/**
 * Processes an incoming WhatsApp webhook payload.
 * Extracts text messages, deduplicates, resolves the target store,
 * checks quota, loads history, calls the AI model, and sends the reply.
 */
async function processIncomingWhatsappMessage(
  payload: WhatsappWebhookPayload
): Promise<void> {
  const entry = payload.entry?.[0];
  if (!entry) return;

  const change = entry.changes?.[0];
  if (!change) return;

  const messages = change.value?.messages;
  if (!messages || messages.length === 0) return;

  for (const msg of messages) {
    // Only process text messages
    if (msg.type !== 'text' || !msg.text?.body) continue;

    const waMessageId = msg.id;
    const from = msg.from;
    const text = msg.text.body;

    // Deduplication: skip if this waMessageId was already processed
    const existing = await prisma.whatsappMessage.findUnique({
      where: { waMessageId },
      select: { id: true },
    });
    if (existing) continue;

    // Resolve the target store
    const storeResult = await resolveStoreService({ phoneNumber: from, messageText: text });

    if (!storeResult) {
      await sendWhatsappMessage({ to: from, text: ONBOARDING_MESSAGE }).catch(
        (err: unknown) => console.error('[WhatsApp] send onboarding error:', err)
      );
      continue;
    }

    const { storeId, ownerId, storeName } = storeResult;

    // Check quota against the store owner's plan
    const subscription = await getSubscriptionByUserIdData(ownerId);
    const planType = subscription?.accountType ?? 'FREE';
    const quotaStatus = await checkQuotaService({ userId: ownerId, planType });

    if (!quotaStatus.allowed) {
      await sendWhatsappMessage({ to: from, text: QUOTA_EXCEEDED_MESSAGE }).catch(
        (err: unknown) => console.error('[WhatsApp] send quota exceeded error:', err)
      );
      continue;
    }

    // Upsert session (create or refresh lastMessageAt)
    const session = await upsertWhatsappSessionData({ phoneNumber: from, storeId });

    // Load last N messages for context
    const history = await getWhatsappMessagesData(session.id, MAX_HISTORY_MESSAGES);

    // Persist the inbound USER message
    await appendWhatsappMessageData({
      sessionId: session.id,
      role: 'USER' as AiMessageRole,
      content: text,
      waMessageId,
    });

    // Map history to model message format (only USER/ASSISTANT, not TOOL)
    const modelMessages = history
      .filter((m) => m.role === 'USER' || m.role === 'ASSISTANT')
      .map((m) => ({
        role: (m.role === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      }));

    // Add the current user message
    modelMessages.push({ role: 'user', content: text });

    const systemPrompt = buildWhatsappSystemPromptService({ storeName, storeId });

    // Call the AI model (generateText — WhatsApp needs complete responses)
    const result = await generateText({
      model: google(process.env.AI_MODEL_ID ?? 'gemini-2.0-flash'),
      system: systemPrompt,
      messages: modelMessages,
      tools: buildWhatsappReadTools(storeId),
      stopWhen: stepCountIs(3),
    });

    const responseText = result.text;

    // Persist the ASSISTANT message
    await appendWhatsappMessageData({
      sessionId: session.id,
      role: 'ASSISTANT' as AiMessageRole,
      content: responseText,
      waMessageId: null,
    });

    // Increment quota counter
    await incrementCallsUsedData(ownerId).catch((err: unknown) =>
      console.error('[WhatsApp] incrementCallsUsed error:', err)
    );

    // Track token usage (fire-and-forget)
    if (result.usage?.totalTokens != null) {
      trackTokenUsageService({
        userId: ownerId,
        tokensUsed: result.usage.totalTokens,
      });
    }

    // Send the AI response back to the customer
    await sendWhatsappMessage({ to: from, text: responseText });

  }
}
