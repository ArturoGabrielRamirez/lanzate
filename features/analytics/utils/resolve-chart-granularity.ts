/**
 * Resolve Chart Granularity Utility
 *
 * Pure function — no side effects, no Prisma, no Next.js APIs.
 * Determines the time-bucket granularity for the analytics sales chart
 * based on the selected period preset or custom date range.
 *
 * Rules:
 *   7d / 30d           → 'day'
 *   90d                → 'week'
 *   1y / all           → 'month'
 *   custom (≤ 90 days) → 'day'
 *   custom (> 90 days) → 'month'
 */

import { ANALYTICS_MS_PER_DAY } from '@/features/analytics/constants/analytics-chart.constants';

/**
 * Resolves the chart time-bucket granularity from the period preset string
 * or from the explicit dateFrom / dateTo range.
 *
 * @param period   - Preset string: '7d' | '30d' | '90d' | '1y' | 'all' | 'custom'
 * @param dateFrom - ISO date string for the start of a custom range (optional)
 * @param dateTo   - ISO date string for the end of a custom range (optional)
 * @returns        'day' | 'week' | 'month'
 */
export function resolveChartGranularity(
  period: string,
  dateFrom?: string,
  dateTo?: string,
): 'day' | 'week' | 'month' {
  switch (period) {
    case '7d':
    case '30d':
      return 'day';

    case '90d':
      return 'week';

    case '1y':
    case 'all':
      return 'month';

    case 'custom': {
      if (dateFrom && dateTo) {
        const from = new Date(dateFrom);
        const to = new Date(dateTo);
        const diffDays = Math.abs((to.getTime() - from.getTime()) / ANALYTICS_MS_PER_DAY);
        return diffDays > 90 ? 'month' : 'day';
      }
      // Fallback for custom with no dates: daily
      return 'day';
    }

    default:
      // Unknown preset → daily as safe fallback
      return 'day';
  }
}
