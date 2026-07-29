/**
 * Insert Store Employee Data Function
 *
 * Creates a new StoreEmployee record in the database.
 *
 * @param payload - Employee data including permissions, role, storeId, userId
 * @returns The created StoreEmployee record
 */

import { prisma } from '@/features/core';
import type { InviteEmployeePayload } from '@/features/employees/types/employee.types';

import type { StoreEmployee, StoreEmployeeRole } from '@prisma/client';

interface InsertStoreEmployeePayload extends InviteEmployeePayload {
  storeId: string;
  userId: string;
  role: StoreEmployeeRole;
  position?: string;
  department?: string;
  salary?: number;
}

export async function insertStoreEmployeeData(
  payload: InsertStoreEmployeePayload,
): Promise<StoreEmployee> {
  return prisma.storeEmployee.create({
    data: {
      storeId: payload.storeId,
      userId: payload.userId,
      role: payload.role,
      can_create_orders: payload.can_create_orders,
      can_update_orders: payload.can_update_orders,
      can_create_products: payload.can_create_products,
      can_update_products: payload.can_update_products,
      can_manage_stock: payload.can_manage_stock,
      can_process_refunds: payload.can_process_refunds,
      can_view_reports: payload.can_view_reports,
      can_manage_employees: payload.can_manage_employees,
      can_manage_branches: payload.can_manage_branches,
      can_manage_store: payload.can_manage_store,
      position: payload.position,
      department: payload.department,
      salary: payload.salary,
    },
  });
}
