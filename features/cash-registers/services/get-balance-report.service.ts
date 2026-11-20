import { BALANCE_DEFAULT_RANGE_DAYS, BALANCE_MAX_RANGE_DAYS } from '@/features/cash-registers/constants/cash-registers.constants';
import { getBalanceMovementsData } from '@/features/cash-registers/data/balance/get-balance-movements.data';
import { getBalancePaymentsData } from '@/features/cash-registers/data/balance/get-balance-payments.data';
import { getBalanceRefundsData } from '@/features/cash-registers/data/balance/get-balance-refunds.data';
import { getBalanceSalesAndCostsData } from '@/features/cash-registers/data/balance/get-balance-sales-and-costs.data';
import { getBalanceShiftDifferencesData } from '@/features/cash-registers/data/balance/get-balance-shift-differences.data';
import { getBalanceStoreExpensesData } from '@/features/cash-registers/data/balance/get-balance-store-expenses.data';
import { listBalanceStoreExpensesData } from '@/features/cash-registers/data/balance/list-balance-store-expenses.data';
import type { BalanceFiltersSchemaInput } from '@/features/cash-registers/schemas/balance-filters.schema';
import type { BalanceFilters, BalanceReport } from '@/features/cash-registers/types/cash-registers.types';
import { computeBalanceResult } from '@/features/cash-registers/utils/compute-balance-result';
import { summarizeBalanceFlow } from '@/features/cash-registers/utils/summarize-balance-flow';
import { endOfDayInTimeZone, formatDateInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A `YYYY-MM-DD` as a UTC midnight: plain calendar math, no time zone involved. */
function dayToUtc(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date);
}

/**
 * The filters with their defaults: without days, the last
 * `BALANCE_DEFAULT_RANGE_DAYS` Argentine days up to today; with only one of
 * them, that one day; reversed days are swapped. A period longer than
 * `BALANCE_MAX_RANGE_DAYS` keeps `to` and moves `from` forward
 * (`rangeCapped`, the screen says so).
 */
export function resolveBalanceFilters(input: BalanceFiltersSchemaInput, now: Date): BalanceFilters {
  const today = formatDateInTimeZone(now);
  // Noon of the first day, so the day math never lands on a midnight edge
  const defaultFrom = formatDateInTimeZone(
    new Date(startOfDayInTimeZone(today).getTime() - (BALANCE_DEFAULT_RANGE_DAYS - 1) * DAY_MS + DAY_MS / 2),
  );

  let from = input.from ?? (input.to ? input.to : defaultFrom);
  let to = input.to ?? (input.from ? input.from : today);
  if (from > to) [from, to] = [to, from];

  const rangeCapped = (dayToUtc(to) - dayToUtc(from)) / DAY_MS + 1 > BALANCE_MAX_RANGE_DAYS;
  if (rangeCapped) from = new Date(dayToUtc(to) - (BALANCE_MAX_RANGE_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);

  return {
    from,
    to,
    branchId: input.branchId ?? null,
    registerId: input.registerId ?? null,
    cashierUserId: input.cashierUserId ?? null,
    rangeCapped,
  };
}

/**
 * Get Balance Report Service
 *
 * Everything the balance page shows (spec §4.14): turns the filter's
 * Argentine days into their first and last instant (`startOfDayInTimeZone` /
 * `endOfDayInTimeZone`, the same days the shift history uses), reads the
 * period in parallel and builds the two views:
 * - "Flujo de caja": `summarizeBalanceFlow`;
 * - "Resultado", with and without costs and expenses: `computeBalanceResult`
 *   (the screen switches between them without asking again);
 * - the off-drawer expenses one by one, voided ones included (stage 18).
 *
 * The register and cashier filters narrow the cash flow; the result is always
 * of the store or the chosen branch (`hasCashScope` tells the screen to say so).
 *
 * Permission (`can_view_reports`) and the release flag are checked by the page.
 */
export async function getBalanceReportService(storeId: string, filters: BalanceFilters): Promise<BalanceReport> {
  const query = {
    storeId,
    from: startOfDayInTimeZone(filters.from),
    to: endOfDayInTimeZone(filters.to),
    branchId: filters.branchId,
    registerId: filters.registerId,
    cashierUserId: filters.cashierUserId,
  };

  const [payments, refunds, movements, shifts, storeExpenses, salesAndCosts, storeExpenseItems] = await Promise.all([
    getBalancePaymentsData(query),
    getBalanceRefundsData(query),
    getBalanceMovementsData(query),
    getBalanceShiftDifferencesData(query),
    getBalanceStoreExpensesData(query),
    getBalanceSalesAndCostsData(query),
    listBalanceStoreExpensesData(query),
  ]);

  const flow = summarizeBalanceFlow({
    payments,
    refunds,
    movements,
    shifts,
    storeExpenses,
    registerId: filters.registerId,
    cashierUserId: filters.cashierUserId,
  });
  const resultInput = { salesAndCosts, movements, storeExpenses };

  const isEmpty =
    payments.length === 0 &&
    refunds.length === 0 &&
    movements.length === 0 &&
    shifts.length === 0 &&
    storeExpenses.length === 0 &&
    salesAndCosts.salesGross === 0 &&
    salesAndCosts.soldCost === 0;

  return {
    filters,
    flow,
    resultWithCosts: computeBalanceResult(resultInput, { withCosts: true }),
    resultWithoutCosts: computeBalanceResult(resultInput, { withCosts: false }),
    hasCashScope: filters.registerId !== null || filters.cashierUserId !== null,
    isEmpty,
    storeExpenseItems,
  };
}
