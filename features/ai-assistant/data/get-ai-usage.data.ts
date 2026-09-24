/**
 * Get AI Usage Data Function
 *
 * Finds or upserts the AiUsage record for a given user and the current
 * billing period (first day of the current UTC month at midnight).
 * If no record exists for the period, one is created with callsUsed = 0.
 *
 * @param userId - The ID of the user whose usage to retrieve
 * @returns The AiUsage record for the current period
 */
import { prisma } from '@/lib/prisma';
import { getCurrentPeriodStart } from '@/features/ai-assistant/utils/period-start';

import type { AiUsage } from '@prisma/client';

export async function getAiUsageData(userId: string): Promise<AiUsage> {
  const periodStart = getCurrentPeriodStart();

  return prisma.aiUsage.upsert({
    where: {
      userId_periodStart: { userId, periodStart },
    },
    create: {
      userId,
      periodStart,
      callsUsed: 0,
      tokensUsed: 0,
    },
    update: {},
  });
}
