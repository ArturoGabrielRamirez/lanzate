import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { SidebarAccessContext } from '@/features/employees/types/employee.types';

/**
 * Whether someone can see the cash-registers screen (`operations/cash-registers`)
 * and its menu entry (spec §6.3, §7): the store is inside the release flag
 * (§4.18), and the person is the owner, or has `can_manage_branches` or
 * `can_supervise_cash_registers`.
 *
 * Pure, so the route guard, the desktop side nav and the mobile panel answer
 * the same. Without a store id or an access context the answer is no: this
 * entry is behind a flag, so "unknown" never shows it.
 */
export function canSeeCashRegistersScreen(
  storeId: string | undefined,
  accessContext: SidebarAccessContext | undefined,
): boolean {
  if (!storeId || !isCashRegistersAvailable(storeId)) return false;
  if (!accessContext) return false;
  if (accessContext.isOwner) return true;
  return accessContext.permissions.can_manage_branches === true || accessContext.permissions.can_supervise_cash_registers === true;
}
