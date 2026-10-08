/**
 * Evict Conversations Service
 *
 * Runs a single eviction pass across all billing plans (FREE, PRO, ENTERPRISE).
 * For each plan the service resolves the configured retention period in days,
 * queries for closed conversations whose `updatedAt` is older than that period,
 * and hard-deletes each one (messages are removed via cascade).
 *
 * Eviction follows FIFO order — the oldest conversation (smallest `updatedAt`)
 * is deleted first. Entire conversations are always evicted; individual messages
 * are never trimmed mid-conversation.
 *
 * @returns Total number of conversations evicted across all plans (for logging)
 *
 * @example
 * const { evicted } = await evictConversationsService();
 * console.log(`Evicted ${evicted} conversations`);
 */
import { RETENTION_DAYS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { deleteConversationData } from '@/features/ai-assistant/data/delete-conversation.data';
import { listEvictableConversationsData } from '@/features/ai-assistant/data/list-evictable-conversations.data';

export async function evictConversationsService(): Promise<{ evicted: number }> {
  let totalEvicted = 0;

  // Iterate over every plan type defined in RETENTION_DAYS (FREE, PRO, ENTERPRISE)
  for (const planType of Object.keys(RETENTION_DAYS)) {
    const retentionDays = RETENTION_DAYS[planType];

    // Fetch candidates in FIFO order (oldest updatedAt first)
    const candidates = await listEvictableConversationsData(retentionDays);

    // Delete each conversation; messages are removed via cascade
    for (const conversation of candidates) {
      await deleteConversationData(conversation.id);
      totalEvicted += 1;
    }
  }

  return { evicted: totalEvicted };
}
