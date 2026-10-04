/**
 * Get Store Access Context Data Function
 *
 * Single Prisma query that determines how a user relates to a store:
 * - Owner: returns { store, isOwner: true, permissions: null }
 * - Active Employee: returns { store, isOwner: false, permissions: StoreEmployeePermissions }
 * - No relation: returns null
 *
 * Wrapped with React cache() for layout-level deduplication —
 * the layout and individual pages can both call this without an extra DB round-trip.
 *
 * @param subdomain - The store's subdomain
 * @param userId - The database user ID (not supabaseId)
 * @returns StoreAccessContext or null
 */

import { cache } from 'react';

import { prisma } from '@/features/core';
import type { StoreAccessContext } from '@/features/employees/types/employee.types';

export const getStoreAccessContextData = cache(
  async (subdomain: string, userId: string): Promise<StoreAccessContext | null> => {
    const store = await prisma.store.findFirst({
      where: { subdomain: subdomain.toLowerCase() },
      include: {
        employees: {
          where: {
            userId,
            is_active: true,
          },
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
            can_manage_promotions: true,
          },
        },
      },
    });

    if (!store) {
      return null;
    }

    if (store.ownerId === userId) {
      const { employees: _, ...storeData } = store;
      return { store: storeData, isOwner: true, permissions: null };
    }

    const employeeRecord = store.employees[0];
    if (employeeRecord) {
      const { employees: _, ...storeData } = store;
      return {
        store: storeData,
        isOwner: false,
        permissions: employeeRecord,
      };
    }

    return null;
  },
);
