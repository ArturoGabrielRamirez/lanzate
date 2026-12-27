'use server';

import { getAnalyticsKpisData } from '@/features/analytics/data/get-analytics-kpis.data';
import { getAnalyticsSchema } from '@/features/analytics/schemas/get-analytics.schema';
import type { AnalyticsKpisResult } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Analytics KPIs Action
 *
 * Returns current-period and prior-period KPI aggregations for the
 * given store, period preset, and optional branch filter.
 * Requires a session and `can_view_reports` on the store (owner always passes).
 * Read-only — no revalidatePath call.
 */
export async function getAnalyticsKpisAction(input: Record<string, unknown>) {
  return actionWrapper<AnalyticsKpisResult>(async () => {
    const { dbUser } = await requireAuth();

    const validated = await getAnalyticsSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    });

    await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_view_reports');

    const { from, to, priorFrom, priorTo } = computePeriodDates(
      validated.period,
      validated.dateFrom,
      validated.dateTo,
    );

    const data = await getAnalyticsKpisData({
      storeId: validated.storeId,
      dateFrom: from,
      dateTo: to,
      priorFrom,
      priorTo,
      branchId: validated.branchId,
    });

    return formatSuccess('analytics.success.kpisFetched', data);
  });
}
