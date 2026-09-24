'use server';

/**
 * Get Quota Status Server Action
 *
 * Returns the current quota status for a user, including how many messages
 * have been used this billing period, the plan limit, and the remaining count.
 *
 * Used by the chat panel to display "X mensajes restantes este mes" and to
 * determine whether the quota-exhausted view should be shown.
 *
 * Wrapped with `actionWrapper` for consistent error handling.
 *
 * @param params.userId - The database user ID to check quota for
 * @param params.planType - The user's billing plan (FREE | PRO | ENTERPRISE)
 * @returns ServerResponse containing the QuotaStatus object
 *
 * @example
 * const result = await getQuotaStatusAction({ userId: 'user-123', planType: 'FREE' });
 * if (!result.hasError) {
 *   setQuotaStatus(result.payload);
 * }
 */

import { checkQuotaService } from '@/features/ai-assistant/services/check-quota.service';
import type { QuotaStatus } from '@/features/ai-assistant/types/ai-assistant.types';
import type { ServerResponse } from '@/features/global/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

interface GetQuotaStatusParams {
  userId: string;
  planType: string;
}

export async function getQuotaStatusAction(
  params: GetQuotaStatusParams
): Promise<ServerResponse<QuotaStatus>> {
  return actionWrapper(async () => {
    const { userId, planType } = params;

    const quotaStatus = await checkQuotaService({ userId, planType });

    return formatSuccess('Estado de cuota obtenido correctamente', quotaStatus);
  });
}
