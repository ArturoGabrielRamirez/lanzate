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
import { findConversationForUserData } from '@/features/ai-assistant/data/find-conversation-for-user.data';
import { getConversationMessagesData } from '@/features/ai-assistant/data/get-conversation-messages.data';
import { getNaviStoreAccessData } from '@/features/ai-assistant/data/get-navi-store-access.data';
import { loadConversationHistorySchema } from '@/features/ai-assistant/schemas/load-conversation-history.schema';
import type { LoadConversationHistoryParams, LoadConversationHistoryResult } from '@/features/ai-assistant/types/ai-assistant.types';
import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

export async function loadConversationHistoryAction(
  params: LoadConversationHistoryParams
): Promise<ServerResponse<LoadConversationHistoryResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const { conversationId } = await loadConversationHistorySchema.validate(params, {
      abortEarly: false,
      stripUnknown: true,
    });

    // Missing and foreign conversations give the same error
    const conversation = await findConversationForUserData(conversationId, dbUser.id);
    if (!conversation) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    // The person may have left the store (or it was closed) since the conversation
    const access = await getNaviStoreAccessData(dbUser.id, conversation.storeId);
    if (!access) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const result = await getConversationMessagesData(conversationId, {
      limit: CONTEXT_WINDOW_SIZE,
    });

    return formatSuccess('Historial cargado correctamente', result);
  });
}
