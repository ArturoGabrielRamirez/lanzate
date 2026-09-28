/**
 * Track Token Usage Service
 *
 * Fire-and-forget service that increments the tokensUsed counter for the current
 * billing period. Called from the onFinish callback of streamText using the
 * response usage metadata from the AI model.
 *
 * Token usage is tracked for internal cost monitoring only and is never exposed
 * to the user as a quota limit.
 *
 * @param params.userId - The ID of the user whose token usage to track
 * @param params.tokensUsed - The number of tokens consumed by the response
 *
 * @example
 * // In the onFinish callback of streamText — fire-and-forget, no await needed
 * trackTokenUsageService({ userId, tokensUsed: usage.totalTokens });
 */
import { incrementTokensUsedData } from '@/features/ai-assistant/data/increment-tokens-used.data';
import type { TrackTokenUsageParams } from '@/features/ai-assistant/types/ai-assistant.types';

export async function trackTokenUsageService(
  params: TrackTokenUsageParams
): Promise<void> {
  const { userId, tokensUsed } = params;

  // Fire-and-forget: errors here are silently swallowed to avoid disrupting the response.
  // Token tracking failure must never affect the user experience.
  await incrementTokensUsedData(userId, tokensUsed).catch(() => {
    // Intentionally silent — token tracking is internal cost monitoring only
  });
}
