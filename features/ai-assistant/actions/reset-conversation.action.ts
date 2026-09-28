'use server';

import { closeConversationData } from '@/features/ai-assistant/data/close-conversation.data';
import { findOpenConversationData } from '@/features/ai-assistant/data/find-open-conversation.data';
import type { ResetConversationParams } from '@/features/ai-assistant/types/ai-assistant.types';
import { requireAuth } from '@/features/auth/utils';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Closes the active AI conversation for the current user + store.
 * The next message will trigger findOrCreateConversationData to start fresh,
 * clearing any confusing tool-call history that caused empty model responses.
 * No-ops silently if there is no open conversation.
 */
export async function resetConversationAction(
  params: ResetConversationParams
): Promise<ServerResponse<null>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const { storeId } = params;

    if (!storeId) return formatSuccess('No hay conversación activa', null);

    const conversation = await findOpenConversationData(dbUser.id, storeId);

    if (conversation) {
      await closeConversationData(conversation.id);
    }

    return formatSuccess('Conversación reiniciada', null);
  });
}
