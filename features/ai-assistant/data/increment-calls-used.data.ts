/**
 * Increment Calls Used Data Function
 *
 * Atomically increments the callsUsed counter by 1 on the AiUsage record
 * for the current billing period. Uses Prisma's `increment` operator to
 * avoid race conditions under concurrent requests.
 *
 * Called after each user turn is successfully sent to the model.
 *
 * @param userId - The ID of the user whose call count to increment
 * @returns The updated AiUsage record
 */
import { prisma } from '@/lib/prisma';
import { getCurrentPeriodStart } from '@/features/ai-assistant/utils/period-start';

import type { AiUsage } from '@prisma/client';

export async function incrementCallsUsedData(userId: string): Promise<AiUsage> {
  const periodStart = getCurrentPeriodStart();

  return prisma.aiUsage.update({
    where: {
      userId_periodStart: { userId, periodStart },
    },
    data: {
      callsUsed: { increment: 1 },
    },
  });
}
