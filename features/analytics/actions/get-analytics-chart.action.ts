'use server';

import { getAnalyticsChartData } from '@/features/analytics/data/get-analytics-chart.data';
import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type { AnalyticsChartBucket } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Get Analytics Chart Action
 *
 * Returns time-bucketed revenue data for the sales trend chart.
 * Granularity is automatically resolved from the period preset.
 * Read-only — no revalidatePath call.
 */
export async function getAnalyticsChartAction(input: Record<string, unknown>) {
  return actionWrapper<AnalyticsChartBucket[]>(async () => {
    const validated = await getAnalyticsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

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
