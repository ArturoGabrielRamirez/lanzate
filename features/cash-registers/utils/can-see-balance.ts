import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import type { SidebarAccessContext } from '@/features/employees/types/employee.types';

/**
 * Whether someone can see the balance (`analytics/balance`) and its menu entry:
 * the same guard as the route (stage 17, spec §4.18, §7): the store is inside
 * the cash-registers release flag, and the person is the owner or has
 * `can_view_reports`.
 *
 * Pure, so the desktop side nav and the mobile toolbar answer the same. Without
 * a store id or an access context the answer is no: the entry is behind a flag.
 */
export function canSeeBalance(
  storeId: string | undefined,
  accessContext: SidebarAccessContext | undefined,
): boolean {
  if (!storeId || !isCashRegistersAvailable(storeId)) return false;
  if (!accessContext) return false;
  if (accessContext.isOwner) return true;
  return accessContext.permissions.can_view_reports === true;
}
