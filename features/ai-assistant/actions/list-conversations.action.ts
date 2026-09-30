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

import { listConversationsForStore } from '@/features/ai-assistant/data/list-conversations-for-store.data';
import type { ConversationListItem } from '@/features/ai-assistant/types/ai-assistant.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

interface ListConversationsParams {
  storeId: string;
}

interface ListConversationsResult {
  conversations: ConversationListItem[];
}

export async function listConversationsAction(
  params: ListConversationsParams
): Promise<ServerResponse<ListConversationsResult>> {
  return actionWrapper(async () => {
    const { storeId } = params;

    const conversations = await listConversationsForStore({ storeId });

    return formatSuccess('Conversaciones cargadas correctamente', { conversations });
  });
}
