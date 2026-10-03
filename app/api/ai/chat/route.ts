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

import { CONTEXT_WINDOW_SIZE, CONVERSATION_SOFT_CAP, SUMMARIZE_THRESHOLD } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { appendMessageData } from '@/features/ai-assistant/data/append-message.data';
import { findOrCreateConversationData } from '@/features/ai-assistant/data/find-or-create-conversation.data';
import { getConversationMessagesData } from '@/features/ai-assistant/data/get-conversation-messages.data';
import { getNaviStoreAccessData } from '@/features/ai-assistant/data/get-navi-store-access.data';
import { incrementCallsUsedData } from '@/features/ai-assistant/data/increment-calls-used.data';
import { updateConversationSummaryData } from '@/features/ai-assistant/data/update-conversation-summary.data';
import { aiChatRequestSchema } from '@/features/ai-assistant/schemas/ai-chat-request.schema';
import { buildReadTools, buildWriteTools } from '@/features/ai-assistant/services/ai-tools.service';
import { buildSystemPromptService } from '@/features/ai-assistant/services/build-system-prompt.service';
import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import { summarizeConversationService } from '@/features/ai-assistant/services/summarize-conversation.service';
import { trackTokenUsageService } from '@/features/ai-assistant/services/track-token-usage.service';
import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserIdData } from '@/features/billing/data/getSubscriptionByUserId.data';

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

    // 3. Verify the user has a valid relationship with the store (owner or active employee)
    const accessContextResult = await getNaviStoreAccessData(dbUserId, storeId);

    if (!accessContextResult) {
      return Response.json(
        { code: 'FORBIDDEN', message: 'No tenés acceso a esta tienda.' },
        { status: 403 }
      );
    }

    const { storeName, ...accessContext } = accessContextResult;

    // 4. Check message quota for the current billing period
    // Retrieve the user's plan type from their subscription (default FREE)
    const subscription = await getSubscriptionByUserIdData(dbUserId);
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
    let conversation = await findOrCreateConversationData(dbUserId, storeId);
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
    const { messages: historyMessages, totalCount } = await getConversationMessagesData(
      conversationId,
      { limit: CONTEXT_WINDOW_SIZE }
    );

    // 7b. Auto-summarize when the conversation grows past the threshold and no
    //     summary exists yet. Wrapped in try/catch so a summarization failure
    //     never breaks the streaming response.
    if (totalCount > SUMMARIZE_THRESHOLD && !conversation.contextSummary) {
      try {
        const summary = await summarizeConversationService({ messages: historyMessages });
        await updateConversationSummaryData({ conversationId: conversation.id, summary });
        conversation = { ...conversation, contextSummary: summary };
      } catch (err) {
        console.error('[navi] summarization failed, continuing without summary', err);
      }
    }

    // Build model messages, prepending a synthetic summary pair when a prior
    // context summary exists so the model has access to older conversation context.
    const summaryMessages = conversation.contextSummary
      ? [
          { role: 'user' as const, content: 'Resumen de conversación anterior:' },
          { role: 'assistant' as const, content: conversation.contextSummary },
        ]
      : [];
    const modelMessages = [...summaryMessages, ...toModelMessages(historyMessages)];

    // 8. Build system prompt
    const locale = deriveLocale(request);
    const systemPrompt = buildSystemPromptService({
      storeName,
      storeId,
      locale,
      accessContext,
    });

    // 9. Call streamText with both read and write AI tools
    //
    // `capturedToolContent` is filled by the ToolResultCallback passed to the
    // tool builders. Each tool's execute() calls it synchronously before
    // returning, guaranteeing the value is set by the time onFinish fires.
    // This replaces the unreliable onStepFinish approach (toolResults was
    // consistently empty in AI SDK v6 with Gemini).
    let capturedToolContent = '';

    const prefixMap: Record<string, string> = {
      list_products: 'Consulté la lista de productos de la tienda:',
      list_branches: 'Consulté las sucursales de la tienda:',
      get_stats: 'Obtuve las estadísticas de la tienda:',
    };

    const onToolResult = (toolName: string, content: string) => {
      if (capturedToolContent) return; // keep first tool result only
      const prefix = prefixMap[toolName];
      capturedToolContent = prefix ? `${prefix}\n\n${content}` : content;
    };

    const result = streamText({
      model: google(process.env.AI_MODEL_ID ?? 'gemini-3.8-flash'),
      system: systemPrompt,
      messages: modelMessages,
      tools: { ...buildReadTools(storeId, accessContext, onToolResult), ...buildWriteTools(storeId, accessContext, onToolResult) },
      maxSteps: 3,
      onFinish: async ({ text, finishReason, totalUsage }) => {
        const contentToStore = text || capturedToolContent;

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
