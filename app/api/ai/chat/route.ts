/**
 * Streaming AI Chat Route Handler
 *
 * POST /api/ai/chat
 *
 * Accepts { conversationId?: string; message: string; storeId: string } in the
 * request body and returns a streaming response powered by the Vercel AI SDK.
 *
 * Flow:
 * 1. Authenticate the request via Supabase Auth
 * 2. Validate request body with Yup schema
 * 3. Verify the storeId belongs to the authenticated user
 * 4. Check message quota for the current billing period
 * 5. Resolve or create the active conversation; enforce soft cap
 * 6. Persist user message to AiMessage BEFORE calling the model
 * 7. Load conversation history for context window
 * 8. Build system prompt with store context and active locale
 * 9. Call streamText with AI read + write tools and return the streaming response
 * 10. onFinish: persist assistant message, increment quota counter, track tokens
 *
 * Error responses are structured JSON with a `code` field for client-side handling.
 * Do NOT use actionWrapper here — Route Handlers return Response directly.
 */

import { google } from '@ai-sdk/google';
import { streamText } from 'ai';

import { CONTEXT_WINDOW_SIZE, CONVERSATION_SOFT_CAP } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { appendMessageData } from '@/features/ai-assistant/data/append-message.data';
import { findOrCreateConversationData } from '@/features/ai-assistant/data/find-or-create-conversation.data';
import { getConversationMessagesData } from '@/features/ai-assistant/data/get-conversation-messages.data';
import { incrementCallsUsedData } from '@/features/ai-assistant/data/increment-calls-used.data';
import { aiChatRequestSchema } from '@/features/ai-assistant/schemas/ai-chat-request.schema';
import { buildReadTools, buildWriteTools } from '@/features/ai-assistant/services/ai-tools.service';
import { buildSystemPromptService } from '@/features/ai-assistant/services/build-system-prompt.service';
import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import { trackTokenUsageService } from '@/features/ai-assistant/services/track-token-usage.service';
import { requireAuth } from '@/features/auth/utils';
import { prisma } from '@/lib/prisma';

import type { AiMessage, AiMessageRole } from '@prisma/client';


/**
 * Derives the app locale from the Referer URL (the Next.js route contains /en/ or /es/).
 * Defaults to 'es' — do NOT use Accept-Language as that reflects the browser's OS
 * locale, not the locale the user actually chose inside the app.
 */
function deriveLocale(request: Request): 'es' | 'en' {
  const referer = request.headers.get('referer') ?? '';
  if (/\/en\//.test(referer)) return 'en';
  return 'es';
}

/**
 * Maps stored AiMessage records to the ModelMessage format expected by the
 * Vercel AI SDK v6 streamText function. Only USER and ASSISTANT roles are
 * included in the context window; TOOL messages are skipped as they are
 * handled internally within a single streamText call via maxSteps.
 */
function toModelMessages(
  messages: AiMessage[]
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return messages
    .filter((msg) => msg.role === 'USER' || msg.role === 'ASSISTANT')
    .map((msg) => ({
      role: (msg.role === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: msg.content,
    }));
}

export async function POST(request: Request): Promise<Response> {
  // 1. Authenticate
  let dbUserId: string;
  try {
    const { dbUser } = await requireAuth();
    dbUserId = dbUser.id;
  } catch {
    return Response.json(
      { code: 'UNAUTHORIZED', message: 'Autenticación requerida.' },
      { status: 401 }
    );
  }

  try {
    // 2. Parse and validate request body
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return Response.json(
        { code: 'VALIDATION_ERROR', message: 'Cuerpo de la solicitud inválido.' },
        { status: 400 }
      );
    }

    let validatedBody: { message: string; storeId: string };
    try {
      validatedBody = await aiChatRequestSchema.validate(rawBody, {
        abortEarly: true,
        stripUnknown: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Datos de la solicitud inválidos.';
      return Response.json(
        { code: 'VALIDATION_ERROR', message },
        { status: 400 }
      );
    }

    const { message, storeId } = validatedBody;

    // 3. Verify the storeId belongs to the authenticated user
    const store = await prisma.store.findFirst({
      where: { id: storeId, ownerId: dbUserId },
      select: { id: true, name: true },
    });

    if (!store) {
      return Response.json(
        { code: 'FORBIDDEN', message: 'No tenés acceso a esta tienda.' },
        { status: 403 }
      );
    }

    // 4. Check message quota for the current billing period
    // Retrieve the user's plan type from their subscription (default FREE)
    const subscription = await prisma.subscription.findFirst({
      where: { userId: dbUserId },
      select: { accountType: true },
    });
    const planType = subscription?.accountType ?? 'FREE';

    const quotaStatus = await checkQuotaService({ userId: dbUserId, planType });
    if (!quotaStatus.allowed) {
      return Response.json(
        {
          code: 'QUOTA_EXCEEDED',
          message: 'Alcanzaste el límite de mensajes de tu plan este mes.',
        },
        { status: 429 }
      );
    }

    // 5. Resolve or create the active conversation; enforce soft cap
    const conversation = await findOrCreateConversationData(dbUserId, storeId);
    const conversationId = conversation.id;

    // Check soft cap using the existing conversation's message count
    const { isAtSoftCap } = await getConversationMessagesData(conversationId, {
      limit: 1,
      softCapLimit: CONVERSATION_SOFT_CAP,
    });

    if (isAtSoftCap) {
      return Response.json(
        {
          code: 'CONVERSATION_FULL',
          message:
            'Esta conversación alcanzó el límite de mensajes. Iniciá una nueva conversación.',
        },
        { status: 422 }
      );
    }

    // 6. Persist user message BEFORE calling the model
    await appendMessageData({
      conversationId,
      role: 'USER' as AiMessageRole,
      content: message,
    });

    // 7. Load conversation history for context window (after appending user msg)
    const { messages: historyMessages } = await getConversationMessagesData(
      conversationId,
      { limit: CONTEXT_WINDOW_SIZE }
    );

    // Map stored messages to the format expected by streamText
    const modelMessages = toModelMessages(historyMessages);

    // 8. Build system prompt
    const locale = deriveLocale(request);
    const systemPrompt = buildSystemPromptService({
      storeName: store.name,
      storeId: store.id,
      locale,
    });

    // 9. Call streamText with both read and write AI tools
    const result = streamText({
      model: google(process.env.AI_MODEL_ID ?? 'gemini-3.8-flash'),
      system: systemPrompt,
      messages: modelMessages,
      tools: { ...buildReadTools(storeId), ...buildWriteTools(storeId) },
      maxSteps: 3,
      onFinish: async ({ text, steps, finishReason, totalUsage }) => {
        // When Gemini skips text generation after a tool call, `text` is empty.
        // Fall back to the last tool result so the conversation history stored
        // in DB matches what the client showed via the client-side fallback.
        let contentToStore = text;
        if (!contentToStore && steps.length > 0) {
          // Search ALL steps (not just the last) — Gemini often adds an empty
          // final step after a tool call, so steps[last].toolResults is empty.
          outer: for (let i = steps.length - 1; i >= 0; i--) {
            for (const toolResult of (steps[i].toolResults ?? [])) {
              const output = toolResult.result as unknown;
              if (typeof output === 'string' && output) {
                // Prefix with context so the model recognises on the next turn
                // that it already fetched this data and doesn't re-call the tool.
                const prefixMap: Record<string, string> = {
                  list_products: 'Consulté la lista de productos de la tienda:',
                  list_branches: 'Consulté las sucursales de la tienda:',
                  get_stats: 'Obtuve las estadísticas de la tienda:',
                };
                const prefix = prefixMap[toolResult.toolName] ?? 'Resultado de la herramienta:';
                contentToStore = `${prefix}\n\n${output}`;
                break outer;
              } else if (output && typeof output === 'object') {
                const obj = output as Record<string, unknown>;
                if (typeof obj.summary === 'string' && obj.summary) {
                  contentToStore = obj.summary;
                  break outer;
                }
              }
            }
          }
        }

        await appendMessageData({
          conversationId,
          role: 'ASSISTANT' as AiMessageRole,
          content: contentToStore,
        });

        // Only count quota on successful completions (not on error finishes)
        if (finishReason !== 'error') {
          await incrementCallsUsedData(dbUserId);
        }

        if (totalUsage?.totalTokens != null) {
          trackTokenUsageService({
            userId: dbUserId,
            tokensUsed: totalUsage.totalTokens,
          });
        }
      },
    });

    // Return the streaming response compatible with Vercel AI SDK client hooks
    return result.toUIMessageStreamResponse();
  } catch {
    return Response.json(
      {
        code: 'INTERNAL_ERROR',
        message: 'Ocurrió un error interno. Por favor intentá de nuevo.',
      },
      { status: 500 }
    );
  }
}
