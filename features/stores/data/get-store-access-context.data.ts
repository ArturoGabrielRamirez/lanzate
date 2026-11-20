/**
 * Get Store Access Context Data Functions
 *
 * Single Prisma query that determines how a user relates to a store:
 * - Owner: returns { store, isOwner: true, permissions: null }
 * - Active Employee: returns { store, isOwner: false, permissions: StoreEmployeePermissions }
 * - No relation: returns null
 *
 * Both variants are wrapped with React cache() for request-level deduplication —
 * the layout, individual pages, and server actions can all call these without
 * an extra DB round-trip within the same request.
 */

import { cache } from 'react';

import type { StoreAccessContext } from '@/features/employees/types/employee.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

const EMPLOYEE_PERMISSIONS_SELECT = {
  can_create_orders: true,
  can_update_orders: true,
  can_create_products: true,
  can_update_products: true,
  can_manage_stock: true,
  can_approve_batch_adjustments: true,
  can_process_refunds: true,
  can_view_reports: true,
  can_manage_employees: true,
  can_manage_branches: true,
  can_manage_store: true,
  can_manage_promotions: true,
  can_operate_cash_register: true,
  can_record_cash_movements: true,
  can_supervise_cash_registers: true,
} as const;

function resolveAccessContext(
  store: Prisma.StoreGetPayload<{
    include: {
      employees: {
        select: typeof EMPLOYEE_PERMISSIONS_SELECT;
        where: { userId: string; is_active: boolean };
      };
    };
  }> | null,
  userId: string,
): StoreAccessContext | null {
  if (!store) return null;

  if (store.ownerId === userId) {
    const { employees: _, ...storeData } = store;
    return { store: storeData, isOwner: true, permissions: null };
  }

  const employeeRecord = store.employees[0];
  if (employeeRecord) {
    const { employees: _, ...storeData } = store;
    return { store: storeData, isOwner: false, permissions: employeeRecord };
  }

  return null;
}

/**
 * Resolve store access by subdomain — used by page/layout routes (route param is subdomain).
 *
 * @param subdomain - The store's subdomain
 * @param userId - The database user ID (not supabaseId)
 */
export const getStoreAccessContextData = cache(
  async (subdomain: string, userId: string): Promise<StoreAccessContext | null> => {
    const store = await prisma.store.findFirst({
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        employees: {
          where: { userId, is_active: true },
          select: EMPLOYEE_PERMISSIONS_SELECT,
        },
      },
    });

    return resolveAccessContext(store, userId);
  },
);

/**
 * Resolve store access by store ID — used by server actions whose input carries
 * storeId rather than the route's subdomain.
 *
 * @param storeId - The store's ID
 * @param userId - The database user ID (not supabaseId)
 */
export const getStoreAccessContextByIdData = cache(
  async (storeId: string, userId: string): Promise<StoreAccessContext | null> => {
    const store = await prisma.store.findFirst({
      where: { id: storeId },
      include: {
        employees: {
          where: { userId, is_active: true },
          select: EMPLOYEE_PERMISSIONS_SELECT,
        },
      },
    });

    return resolveAccessContext(store, userId);
  },
);
