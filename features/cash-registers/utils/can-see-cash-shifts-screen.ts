import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { SidebarAccessContext } from '@/features/employees/types/employee.types';

/**
 * Whether someone can see the "Historial de turnos" page (`operations/cash-shifts`)
 * and its menu entry (spec §6.3, §7): the store is inside the release flag
 * (§4.18), and the person is a supervisor — the owner, or
 * `can_supervise_cash_registers`. Same rule as `listCashShiftsAction`.
 *
 * Pure, so the route guard, the desktop side nav and the mobile toolbar answer
 * the same. Without a store id or an access context the answer is no: this
 * entry is behind a flag, so "unknown" never shows it.
 */
export function canSeeCashShiftsScreen(
  storeId: string | undefined,
  accessContext: SidebarAccessContext | undefined,
): boolean {
  if (!storeId || !isCashRegistersAvailable(storeId)) return false;
  if (!accessContext) return false;
  if (accessContext.isOwner) return true;
  return accessContext.permissions.can_supervise_cash_registers === true;
}
