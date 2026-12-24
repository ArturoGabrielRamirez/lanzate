'use server';

import { getAnalyticsChannelBreakdownData } from '@/features/analytics/data/get-analytics-channel-breakdown.data';
import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type { AnalyticsChannelBreakdown } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Analytics Channel Breakdown Action
 *
 * Returns order count and revenue grouped by sales channel (POS / STOREFRONT).
 * Requires a session and `can_view_reports` on the store (owner always passes).
 * Read-only — no revalidatePath call.
 */
export async function getAnalyticsChannelBreakdownAction(input: Record<string, unknown>) {
  return actionWrapper<AnalyticsChannelBreakdown[]>(async () => {
    const { dbUser } = await requireAuth();

    const validated = await getAnalyticsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_view_reports');

    const { from, to } = computePeriodDates(
      validated.period,
      validated.dateFrom,
      validated.dateTo,
    );

    const data = await getAnalyticsChannelBreakdownData({
      storeId: validated.storeId,
      dateFrom: from,
      dateTo: to,
      branchId: validated.branchId,
    });

    return formatSuccess('analytics.success.channelBreakdownFetched', data);
  });
}
