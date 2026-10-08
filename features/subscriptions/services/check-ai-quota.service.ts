/**
 * Check AI Quota Service
 *
 * Service layer logic for validating AI usage against subscription limits.
 */


import { getAiCallsPerMonthLimit, getAiTokensPerMonthLimit, SUBSCRIPTION_ERROR_MESSAGES } from '@/features/subscriptions/config';
import { getAiUsageData } from '@/features/subscriptions/data/get-ai-usage.data';
import type { AiQuotaStatus, AssertAiQuotaInput } from '@/features/subscriptions/types/ai-usage.types';
import { getUtcMonthStart } from '@/features/subscriptions/utils/ai-period.utils';

export async function assertAiQuotaOrThrow({
  userId,
  accountType,
  now = new Date(),
}: AssertAiQuotaInput): Promise<AiQuotaStatus> {
  const periodStart = getUtcMonthStart(now);

  const callsLimit = getAiCallsPerMonthLimit(accountType);
  const tokensLimit = getAiTokensPerMonthLimit(accountType);

  const usage = await getAiUsageData(userId, periodStart);
  const callsUsed = usage?.callsUsed ?? 0;
  const tokensUsed = usage?.tokensUsed ?? 0;

  if (callsUsed >= callsLimit) {
    throw new Error(SUBSCRIPTION_ERROR_MESSAGES.AI_LIMIT_CALLS);
  }

  if (tokensUsed >= tokensLimit) {
    throw new Error(SUBSCRIPTION_ERROR_MESSAGES.AI_LIMIT_TOKENS);
  }

  return {
    periodStart,
    callsUsed,
    tokensUsed,
    callsLimit,
    tokensLimit,
  };
}
