'use server';

import { getAnalyticsChartData } from '@/features/analytics/data/get-analytics-chart.data';
import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type { AnalyticsChartBucket } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';
import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Analytics Chart Action
 *
 * Returns time-bucketed revenue data for the sales trend chart.
 * Granularity is automatically resolved from the period preset.
 * Requires a session and `can_view_reports` on the store (owner always passes).
 * Read-only — no revalidatePath call.
 */
export async function getAnalyticsChartAction(input: Record<string, unknown>) {
  return actionWrapper<AnalyticsChartBucket[]>(async () => {
    const { dbUser } = await requireAuth();

    const validated = await getAnalyticsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_view_reports');

    const granularity = resolveChartGranularity(
      validated.period,
      validated.dateFrom,
      validated.dateTo,
    );

    const { from, to } = computePeriodDates(
      validated.period,
      validated.dateFrom,
      validated.dateTo,
    );

    const data = await getAnalyticsChartData({
      storeId: validated.storeId,
      dateFrom: from,
      dateTo: to,
      branchId: validated.branchId,
      granularity,
    });

    return formatSuccess('analytics.success.chartFetched', data);
  });
}
