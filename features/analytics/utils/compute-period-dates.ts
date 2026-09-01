/**
 * Compute Period Dates Utility
 *
 * Pure function — no side effects, no Prisma, no Next.js APIs.
 * Converts a period preset string + optional custom dates into concrete
 * Date objects for the current period and the symmetric prior period.
 *
 * Prior period is defined as the N calendar days immediately preceding
 * the current window, where N = number of days in the current window.
 */

import { ANALYTICS_MS_PER_DAY } from '@/features/analytics/constants/analytics-chart.constants';
import type { PeriodDates } from '@/features/analytics/types';

/**
 * Returns the start of a given date (midnight UTC).
 */
function startOfDay(d: Date): Date {
  const result = new Date(d);
  result.setUTCHours(0, 0, 0, 0);
  return result;
}

/**
 * Returns the end of a given date (23:59:59.999 UTC).
 */
function endOfDay(d: Date): Date {
  const result = new Date(d);
  result.setUTCHours(23, 59, 59, 999);
  return result;
}

/**
 * Subtracts N whole days from a Date.
 */
function subtractDays(d: Date, days: number): Date {
  return new Date(d.getTime() - days * ANALYTICS_MS_PER_DAY);
}

/**
 * Resolves a period preset or custom date range into concrete Date objects.
 * Also computes a symmetric prior-period window for KPI trend comparison.
 *
 * @param period   - Preset string: '7d' | '30d' | '90d' | '1y' | 'all' | 'custom'
 * @param dateFrom - ISO date string for the start of a custom range (optional)
 * @param dateTo   - ISO date string for the end of a custom range (optional)
 * @returns PeriodDates with current window (from/to) and prior window (priorFrom/priorTo)
 */
export function computePeriodDates(
  period: string,
  dateFrom?: string,
  dateTo?: string,
): PeriodDates {
  const now = new Date();
  const today = endOfDay(now);

  let from: Date;
  let to: Date;

  switch (period) {
    case '7d':
      from = startOfDay(subtractDays(now, 7));
      to = today;
      break;

    case '30d':
      from = startOfDay(subtractDays(now, 30));
      to = today;
      break;

    case '90d':
      from = startOfDay(subtractDays(now, 90));
      to = today;
      break;

    case '1y':
      from = startOfDay(subtractDays(now, 365));
      to = today;
      break;

    case 'all':
      // Use a sufficiently early epoch date that predates any order data
      from = new Date('2020-01-01T00:00:00.000Z');
      to = today;
      break;

    case 'custom': {
      if (dateFrom && dateTo) {
        from = startOfDay(new Date(dateFrom));
        to = endOfDay(new Date(dateTo));
      } else {
        // Fallback to 30d if custom range is incomplete
        from = startOfDay(subtractDays(now, 30));
        to = today;
      }
      break;
    }

    default:
      // Unknown preset → 30d fallback
      from = startOfDay(subtractDays(now, 30));
      to = today;
  }

  // Compute symmetric prior period
  const windowDays = Math.ceil((to.getTime() - from.getTime()) / ANALYTICS_MS_PER_DAY);
  const priorTo = endOfDay(subtractDays(from, 1));
  const priorFrom = startOfDay(subtractDays(from, windowDays));

  return { from, to, priorFrom, priorTo };
}
