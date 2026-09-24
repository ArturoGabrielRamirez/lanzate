'use server';

/**
 * Load Conversation History Server Action
 *
 * Fetches the most recent messages for a given conversation to hydrate the
 * chat panel on initial load. Uses the CONTEXT_WINDOW_SIZE constant for the
 * number of messages to return.
 *
 * Wrapped with `actionWrapper` for consistent error handling.
 *
 * @param params.conversationId - The conversation to load history for
 * @returns ServerResponse containing the message array
 *
 * @example
 * const result = await loadConversationHistoryAction({ conversationId: 'conv-123' });
 * if (!result.hasError) {
 *   setMessages(result.payload.messages);
 * }
 */

import { CONTEXT_WINDOW_SIZE } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { getConversationMessagesData } from '@/features/ai-assistant/data/get-conversation-messages.data';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

import type { AiMessage } from '@prisma/client';

interface LoadConversationHistoryParams {
  conversationId: string;
}

interface LoadConversationHistoryResult {
  messages: AiMessage[];
  totalCount: number;
  isAtSoftCap: boolean;
}

export async function loadConversationHistoryAction(
  params: LoadConversationHistoryParams
): Promise<ServerResponse<LoadConversationHistoryResult>> {
  return actionWrapper(async () => {
    const { conversationId } = params;

    const result = await getConversationMessagesData(conversationId, {
      limit: CONTEXT_WINDOW_SIZE,
    });

    return formatSuccess('Historial cargado correctamente', result);
  });
}
