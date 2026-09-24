/**
 * Increment Tokens Used Data Function
 *
 * Atomically increments the tokensUsed counter by the given count on the
 * AiUsage record for the current billing period. Used in the onFinish callback
 * of streamText for internal cost monitoring only.
 *
 * Tokens are never surfaced to the user as a quota limit.
 *
 * @param userId - The ID of the user whose token count to increment
 * @param count - The number of tokens to add
 * @returns The updated AiUsage record
 */
import { getCurrentPeriodStart } from '@/features/ai-assistant/utils/period-start';
import { prisma } from '@/lib/prisma';

import type { AiUsage } from '@prisma/client';

export async function incrementTokensUsedData(
  userId: string,
  count: number
): Promise<AiUsage> {
  const periodStart = getCurrentPeriodStart();

  return prisma.aiUsage.update({
    where: {
      userId_periodStart: { userId, periodStart },
    },
    data: {
      tokensUsed: { increment: count },
    },
  });
}
