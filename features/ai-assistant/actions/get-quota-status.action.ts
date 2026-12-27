'use server';

/**
 * Get Quota Status Server Action
 *
 * Returns the current quota status for the signed-in user, including how many
 * messages have been used this billing period, the plan limit, and the remaining count.
 * The user and the plan come from the session and its subscription (FREE by default),
 * never from the client, so the screen and the chat route agree.
 *
 * Used by the chat panel to display "X mensajes restantes este mes" and to
 * determine whether the quota-exhausted view should be shown.
 *
 * Wrapped with `actionWrapper` for consistent error handling.
 *
 * @returns ServerResponse containing the QuotaStatus object
 *
 * @example
 * const result = await getQuotaStatusAction();
 * if (!result.hasError) {
 *   setQuotaStatus(result.payload);
 * }
 */

import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import type { QuotaStatus } from '@/features/ai-assistant/types/ai-assistant.types';
import { requireAuth } from '@/features/auth/utils';
import { getSubscriptionByUserIdData } from '@/features/billing/data/getSubscriptionByUserId.data';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

export async function getQuotaStatusAction(): Promise<ServerResponse<QuotaStatus>> {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const subscription = await getSubscriptionByUserIdData(dbUser.id);
    const planType = subscription?.accountType ?? 'FREE';

    const quotaStatus = await checkQuotaService({ userId: dbUser.id, planType });

    return formatSuccess('Estado de cuota obtenido correctamente', quotaStatus);
  });
}
