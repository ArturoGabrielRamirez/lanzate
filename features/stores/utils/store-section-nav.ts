import { canSeeBalance } from '@/features/cash-registers/utils/can-see-balance';
import { canSeeCashRegistersScreen } from '@/features/cash-registers/utils/can-see-cash-registers-screen';
import { canSeeCashShiftsScreen } from '@/features/cash-registers/utils/can-see-cash-shifts-screen';
import type { SidebarAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types';
import type { NavBtn } from '@/features/global/types/sidebar-nav.types';
import { getSubNavButtons } from '@/features/stores/constants/store-admin-sidebar.constants';
import type { SubNavLabels } from '@/features/stores/types/sidebar.types';

/** A store section: the top-level tabs (desktop top nav, mobile toolbar). */
export type StoreSection = 'operations' | 'products' | 'orders' | 'history' | 'analytics' | 'settings';

/**
 * Permissions that make each section visible to an employee (any one of them).
 * The owner always sees every section. Shared by the desktop top nav and the
 * mobile toolbar so the two can't drift.
 */
export const STORE_SECTION_PERMISSIONS: Record<StoreSection, (keyof StoreEmployeePermissions)[] | null> = {
  operations: null,
  products: ['can_create_products', 'can_update_products', 'can_manage_stock'],
  orders: ['can_create_orders', 'can_update_orders', 'can_process_refunds'],
  history: ['can_create_orders', 'can_update_orders', 'can_process_refunds', 'can_view_reports'],
  analytics: ['can_view_reports'],
  settings: ['can_manage_store'],
};

/**
 * Owners always have access. Employees must have at least one of the given permissions.
 * When no accessContext is provided (e.g. during initial load), defaults to showing everything.
 */
export function canSeeStorePermission(
  accessContext: SidebarAccessContext | undefined,
  permissions: (keyof StoreEmployeePermissions)[] | null,
): boolean {
  if (!permissions || !accessContext || accessContext.isOwner) return true;
  return permissions.some((p) => accessContext.permissions[p]);
}

export function canSeeStoreSection(accessContext: SidebarAccessContext | undefined, section: StoreSection): boolean {
  return canSeeStorePermission(accessContext, STORE_SECTION_PERMISSIONS[section]);
}

/** The section a store path segment belongs to; the store root ('') is "Mi tienda". */
export function getStoreSectionForSegment(segment: string): StoreSection | null {
  if (segment === '' || segment === 'operations') return 'operations';
  if (segment === 'products' || segment === 'orders' || segment === 'history' || segment === 'analytics' || segment === 'settings') {
    return segment;
  }
  return null;
}

// A subsegment no route uses: a section that isn't the current one marks none of its links active.
const NO_ACTIVE_SUBSEGMENT = '\u0000';

interface GetStoreSectionNavItemsParams {
  storeBase: string;
  /** The section whose links to build. */
  section: StoreSection;
  /** Where the person is now (path segments after the store base). */
  segment: string;
  subsegment: string;
  subsubsegment?: string;
  labels: SubNavLabels;
  storeId: string | undefined;
  accessContext: SidebarAccessContext | undefined;
}

/**
 * The links of one store section, filtered by the person's permissions: what
 * the desktop side nav lists for the current section and what each menu of the
 * mobile toolbar lists. A section other than the current one gets no active link.
 */
export function getStoreSectionNavItems({
  storeBase,
  section,
  segment,
  subsegment,
  subsubsegment = '',
  labels,
  storeId,
  accessContext,
}: GetStoreSectionNavItemsParams): NavBtn[] {
  const isCurrent = getStoreSectionForSegment(segment) === section;
  const sub = isCurrent && segment !== '' ? subsegment : NO_ACTIVE_SUBSEGMENT;
  const subsub = isCurrent ? subsubsegment : NO_ACTIVE_SUBSEGMENT;
  const items = getSubNavButtons(storeBase, section, sub, labels, subsub);

  switch (section) {
    case 'operations': {
      const isEmployee = accessContext && !accessContext.isOwner;
      return items
        .filter((item) => {
          if (item.href === `${storeBase}/operations/branches`) return canSeeStorePermission(accessContext, ['can_manage_branches']);
          if (item.href === `${storeBase}/operations/employees`) return canSeeStorePermission(accessContext, ['can_manage_employees']);
          // "Cajas": release flag + owner, can_manage_branches or can_supervise_cash_registers.
          if (item.href === `${storeBase}/operations/cash-registers`) return canSeeCashRegistersScreen(storeId, accessContext);
          // "Historial de turnos": release flag + owner or can_supervise_cash_registers.
          if (item.href === `${storeBase}/operations/cash-shifts`) return canSeeCashShiftsScreen(storeId, accessContext);
          return true;
        })
        .map((item) => {
          // "Mi tienda" (first entry). Employees: the store root (their home), active there.
          // Owners: /operations (their dashboard), active at the root or at /operations itself.
          if (item.href !== `${storeBase}/operations`) return item;
          if (isEmployee) return { ...item, href: storeBase, active: segment === '' };
          return { ...item, active: segment === '' || (segment === 'operations' && subsegment === '') };
        });
    }
    case 'products':
      return items.filter((item) => {
        if (item.href === `${storeBase}/products/expiry`) return canSeeStorePermission(accessContext, ['can_manage_stock']);
        if (item.href === `${storeBase}/products/expiry/reports`) {
          return canSeeStorePermission(accessContext, ['can_manage_stock', 'can_approve_batch_adjustments']);
        }
        if (item.href === `${storeBase}/products/promotions`) return canSeeStorePermission(accessContext, ['can_manage_promotions']);
        return true;
      });
    case 'analytics':
      return items.filter((item) => item.href !== `${storeBase}/analytics/balance` || canSeeBalance(storeId, accessContext));
    case 'settings':
      // Danger Zone (delete store) is owner-only — deleting a store is never
      // granted via employee permissions, so don't even link to it.
      return items.filter((item) => !item.href?.endsWith('/settings/danger') || !accessContext || accessContext.isOwner);
    default:
      return items;
  }
}
