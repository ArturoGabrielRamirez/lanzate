/**
 * Get Navi Store Access Data Function
 *
 * Determines the user's access context for a specific store.
 * Returns owner context, employee context (with permissions), or null
 * when the user has no valid relationship with the store.
 *
 * Used by the AI chat route handler to authorize requests and provide
 * access context to tool builders and the system prompt.
 *
 * @param userId - The database user ID
 * @param storeId - The store to check access for
 * @returns NaviAccessContextResult with role + permissions, or null
 */

import type { NaviAccessContextResult, StoreEmployeePermissions } from '@/features/ai-assistant/types/ai-assistant.types';
import { prisma } from '@/lib/prisma';


export async function getNaviStoreAccessData(
  userId: string,
  storeId: string
): Promise<NaviAccessContextResult | null> {
  const store = await prisma.store.findFirst({
    where: { id: storeId, ownerId: userId, deletedAt: null },
    select: { name: true },
  });

  if (store) {
    return { isOwner: true, permissions: null, storeName: store.name };
  }

  const employee = await prisma.storeEmployee.findFirst({
    where: { userId, storeId, is_active: true, store: { deletedAt: null } },
    select: {
      can_create_orders: true,
      can_update_orders: true,
      can_create_products: true,
      can_update_products: true,
      can_manage_stock: true,
      can_process_refunds: true,
      can_view_reports: true,
      can_manage_employees: true,
      can_manage_branches: true,
      can_manage_store: true,
      store: { select: { name: true } },
    },
  });

  if (employee) {
    const { store: empStore, ...permissions } = employee;
    return {
      isOwner: false,
      permissions: permissions as StoreEmployeePermissions,
      storeName: empStore.name,
    };
  }

  return null;
}
