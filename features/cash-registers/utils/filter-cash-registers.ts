import {
  CASH_REGISTER_LIST_PENDING_ONLY,
  CASH_REGISTER_LIST_SORTS,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegisterListFilters, CashRegisterScreenRow } from '@/features/cash-registers/types/cash-registers.types';

/**
 * The registers the cash-registers list shows for its filters. Server-only: the
 * screen's data function builds every register (the plan-blocked status and the
 * cashier names need the whole set), applies this and then cuts the page.
 *
 * - `search`: part of the register's, the branch's or the cashier's name, ignoring case and accents.
 * - `branchId`, `status`: an exact match; empty = all.
 * - `pending`: `CASH_REGISTER_LIST_PENDING_ONLY` keeps the registers with a pending supplier payment.
 * - `sort`: `created` keeps the incoming order; `name` sorts A-Z; `open-longest`
 *   puts the registers in use first, the oldest open shift on top, the rest after
 *   in their incoming order.
 */
export function filterCashRegisters(registers: CashRegisterScreenRow[], filters: CashRegisterListFilters): CashRegisterScreenRow[] {
  const needle = normalize(filters.search.trim());

  const filtered = registers.filter((register) => {
    if (filters.branchId && register.branchId !== filters.branchId) return false;
    if (filters.status && register.status !== filters.status) return false;
    if (filters.pending === CASH_REGISTER_LIST_PENDING_ONLY && register.pendingSupplierPayments.length === 0) return false;
    if (!needle) return true;
    return [register.name, register.branchName, register.cashierName ?? ''].some((text) => normalize(text).includes(needle));
  });

  if (filters.sort === CASH_REGISTER_LIST_SORTS.NAME) {
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base', numeric: true }));
  }
  if (filters.sort === CASH_REGISTER_LIST_SORTS.OPEN_LONGEST) {
    const openedAt = (register: CashRegisterScreenRow) =>
      register.openShift ? new Date(register.openShift.openedAt).getTime() : Number.POSITIVE_INFINITY;
    // Array.prototype.sort is stable, so the registers without a shift keep their order
    return [...filtered].sort((a, b) => openedAt(a) - openedAt(b));
  }
  return filtered;
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es');
}
