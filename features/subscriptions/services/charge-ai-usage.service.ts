/**
 * Charge AI Usage Service
 *
 * Service layer logic to increment monthly AI usage counters.
 */

import { incrementAiUsageData } from '@/features/subscriptions/data/upsert-ai-usage.data';
import type { ChargeAiUsageInput } from '@/features/subscriptions/types/ai-usage.types';
import { getUtcMonthStart } from '@/features/subscriptions/utils/ai-period.utils';

export async function chargeAiUsage({
  userId,
  tokens,
  now = new Date(),
}: ChargeAiUsageInput) {
  const periodStart = getUtcMonthStart(now);

  return incrementAiUsageData(userId, periodStart, {
    callsDelta: 1,
    tokensDelta: tokens,
  });
}
