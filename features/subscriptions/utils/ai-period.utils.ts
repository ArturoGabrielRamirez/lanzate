/**
 * AI Usage Period Utilities
 *
 * Helpers for calculating monthly usage periods in UTC.
 */

/**
 * Returns the start of the current month in UTC (YYYY-MM-01T00:00:00.000Z)
 * for a given date (defaults to now).
 */
export function getUtcMonthStart(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
}

