'use server';

import { AccountType } from '@prisma/client';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getAiCallsPerMonthLimit, getAiTokensPerMonthLimit, SUBSCRIPTION_SUCCESS_MESSAGES } from '@/features/subscriptions/config';
import { getAiUsageData } from '@/features/subscriptions/data/get-ai-usage.data';
import { getUserSubscriptionData } from '@/features/subscriptions/data/getUserSubscription.data';
import type { AiQuotaStatusPayload } from '@/features/subscriptions/types/ai-usage.types';
import { getUtcMonthStart } from '@/features/subscriptions/utils/ai-period.utils';

export async function getAiQuotaStatusAction() {
  return actionWrapper<AiQuotaStatusPayload>(async () => {
    const { dbUser } = await requireAuth();

    const subscription = await getUserSubscriptionData(dbUser.id);
    const accountType = subscription?.accountType ?? AccountType.FREE;

    const periodStart = getUtcMonthStart();
    const usage = await getAiUsageData(dbUser.id, periodStart);

    const callsLimit = getAiCallsPerMonthLimit(accountType);
    const tokensLimit = getAiTokensPerMonthLimit(accountType);

    const callsUsed = usage?.callsUsed ?? 0;
    const tokensUsed = usage?.tokensUsed ?? 0;

    const allowed = callsUsed < callsLimit && tokensUsed < tokensLimit;

    return formatSuccess(SUBSCRIPTION_SUCCESS_MESSAGES.AI_QUOTA_STATUS, {
      periodStart: periodStart.toISOString(),
      callsUsed,
      tokensUsed,
      callsLimit,
      tokensLimit,
      allowed,
    });
  });
}
