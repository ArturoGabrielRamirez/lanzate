'use server';

import { getAnalyticsChannelBreakdownData } from '@/features/analytics/data/get-analytics-channel-breakdown.data';
import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type { AnalyticsChannelBreakdown } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Get Analytics Channel Breakdown Action
 *
 * Returns order count and revenue grouped by sales channel (POS / STOREFRONT).
 * Read-only — no revalidatePath call.
 */
export async function getAnalyticsChannelBreakdownAction(input: Record<string, unknown>) {
  return actionWrapper<AnalyticsChannelBreakdown[]>(async () => {
    const validated = await getAnalyticsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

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
