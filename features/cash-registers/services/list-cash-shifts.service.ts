import { listCashShiftCashiersData } from '@/features/cash-registers/data/list-cash-shift-cashiers.data';
import { listCashShiftsData } from '@/features/cash-registers/data/list-cash-shifts.data';
import type { CashShiftHistoryPage, ListCashShiftsInput } from '@/features/cash-registers/types/cash-registers.types';
import { endOfDayInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone';

/**
 * List Cash Shifts Service
 *
 * The shift history (spec §6.3): turns the filter's days (`YYYY-MM-DD`) into
 * the Argentine day's first and last instant (`startOfDayInTimeZone` /
 * `endOfDayInTimeZone`, the same days the balance uses) and the page into a
 * skip/take. A shift belongs to the day it was closed.
 *
 * The search matches the register and branch names in the query, and the
 * cashier's name here: cashier names don't live on the shift (they are
 * resolved per user, null when anonymized), so the matching cashiers are
 * looked up first and passed as ids. Permission
 * (`can_supervise_cash_registers`, §7) is checked by the action.
 */
export async function listCashShiftsService(input: ListCashShiftsInput): Promise<CashShiftHistoryPage> {
  const page = Math.max(1, Math.floor(input.page));
  const pageSize = Math.max(1, Math.floor(input.pageSize));
  const search = input.search?.trim() || null;

  let searchCashierUserIds: string[] = [];
  if (search) {
    const needle = search.toLocaleLowerCase('es');
    const cashiers = await listCashShiftCashiersData(input.storeId);
    searchCashierUserIds = cashiers
      .filter((cashier) => cashier.name?.toLocaleLowerCase('es').includes(needle))
      .map((cashier) => cashier.userId);
  }

  return listCashShiftsData({
    storeId: input.storeId,
    search,
    searchCashierUserIds,
    branchId: input.branchId || null,
    registerId: input.registerId || null,
    cashierUserId: input.cashierUserId || null,
    closedFrom: input.from ? startOfDayInTimeZone(input.from) : null,
    closedTo: input.to ? endOfDayInTimeZone(input.to) : null,
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
}
