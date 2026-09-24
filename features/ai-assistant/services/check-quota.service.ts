/**
 * Check Quota Service
 *
 * Determines whether a user is allowed to send another AI message this billing
 * period based on their current plan. Returns a QuotaStatus object with full
 * details on usage, limit, and remaining messages.
 *
 * Quota limits by plan:
 * - FREE: 20 messages/month
 * - PRO: 100 messages/month
 * - ENTERPRISE: 1000 messages/month
 *
 * @param params.userId - The ID of the user to check
 * @param params.planType - The user's billing plan (FREE | PRO | ENTERPRISE)
 * @returns QuotaStatus with allowed flag and usage details
 *
 * @example
 * const status = await checkQuotaService({ userId: 'user-123', planType: 'FREE' });
 * if (!status.allowed) return Response.json({ code: 'QUOTA_EXCEEDED' }, { status: 429 });
 */
import { QUOTA_LIMITS } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { getAiUsageData } from '@/features/ai-assistant/data/get-ai-usage.data';
import type { QuotaStatus } from '@/features/ai-assistant/types/ai-assistant.types';

interface CheckQuotaParams {
  userId: string;
  planType: string;
}

export async function checkQuotaService(
  params: CheckQuotaParams
): Promise<QuotaStatus> {
  const { userId, planType } = params;

  // Look up the plan limit — fall back to FREE limit for unrecognised plan types
  const limit = QUOTA_LIMITS[planType] ?? QUOTA_LIMITS['FREE'];

  // Retrieve (or upsert) the current period's usage record
  const usage = await getAiUsageData(userId);

  const used = usage.callsUsed;
  const remaining = Math.max(0, limit - used);
  const allowed = used < limit;

  return { allowed, used, limit, remaining };
}
