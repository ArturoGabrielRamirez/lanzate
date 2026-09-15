'use server';

import { getAnalyticsTopProductsData } from '@/features/analytics/data/get-analytics-top-products.data';
import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type { AnalyticsTopProduct } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Get Analytics Top Products Action
 *
 * Returns the top 10 products by revenue in the selected period.
 * Read-only — no revalidatePath call.
 */
export async function getAnalyticsTopProductsAction(input: Record<string, unknown>) {
  return actionWrapper<AnalyticsTopProduct[]>(async () => {
    const validated = await getAnalyticsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

    const { from, to } = computePeriodDates(
      validated.period,
      validated.dateFrom,
      validated.dateTo,
    );

    const data = await getAnalyticsTopProductsData({
      storeId: validated.storeId,
      dateFrom: from,
      dateTo: to,
      branchId: validated.branchId,
    });

    return formatSuccess('analytics.success.topProductsFetched', data);
  });
}
