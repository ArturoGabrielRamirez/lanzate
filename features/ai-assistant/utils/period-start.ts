/**
 * Period Start Utility
 *
 * Pure helper for computing the first day of the current UTC month at midnight.
 * Used by the quota data layer to key AiUsage records to the billing period.
 *
 * @returns A Date object set to midnight UTC on the 1st of the current month
 *
 * @example
 * // On 2026-09-24, returns 2026-09-01T00:00:00.000Z
 * const periodStart = getCurrentPeriodStart();
 */
export function getCurrentPeriodStart(): Date {
  const now = new Date();
  // Construct midnight UTC on the first day of the current month
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
