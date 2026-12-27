'use server';

/**
 * List Conversations Server Action
 *
 * Returns the most recent conversations for the given store, each with a short
 * preview derived from its first message. Used by ConversationListView to
 * populate the history list on mount.
 *
 * Wrapped with `actionWrapper` for consistent error handling.
 *
 * @param params.storeId - The store to list conversations for
 * @returns ServerResponse containing the conversations array
 *
 * @example
 * const result = await listConversationsAction({ storeId: 'store-123' });
 * if (!result.hasError) {
 *   setConversations(result.payload.conversations);
 * }
 */

import { getNaviStoreAccessData } from '@/features/ai-assistant/data/get-navi-store-access.data';
import { listConversationsForStore } from '@/features/ai-assistant/data/list-conversations-for-store.data';
import { listConversationsSchema } from '@/features/ai-assistant/schemas/list-conversations.schema';
import type {
  ListConversationsParams,
  ListConversationsResult,
} from '@/features/ai-assistant/types/ai-assistant.types';
import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

export async function listConversationsAction(
  params: ListConversationsParams
): Promise<ServerResponse<ListConversationsResult>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const { storeId } = await listConversationsSchema.validate(params, {
      abortEarly: false,
      stripUnknown: true,
    });

    // Owner or active employee of a non-deleted store (same gate as the chat)
    const access = await getNaviStoreAccessData(dbUser.id, storeId);
    if (!access) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    // Each person only sees their own conversations
    const conversations = await listConversationsForStore({ storeId, userId: dbUser.id });

    return formatSuccess('Conversaciones cargadas correctamente', { conversations });
  });
}
