/**
 * Insert Store Employee Data Function
 *
 * Creates a new StoreEmployee record in the database.
 *
 * @param payload - Employee data including permissions, role, storeId, userId
 * @returns The created StoreEmployee record
 */

import { prisma } from '@/features/core';
import type { InsertStoreEmployeePayload, StoreEmployee } from '@/features/employees/types';

import type { Prisma } from '@prisma/client';

export async function insertStoreEmployeeData(
  payload: InsertStoreEmployeePayload,
  tx?: Prisma.TransactionClient,
): Promise<StoreEmployee> {
  const client = tx ?? prisma;
  const permissions = {
    role: payload.role,
    can_create_orders: payload.can_create_orders,
    can_update_orders: payload.can_update_orders,
    can_create_products: payload.can_create_products,
    can_update_products: payload.can_update_products,
    can_manage_stock: payload.can_manage_stock,
    can_approve_batch_adjustments: payload.can_approve_batch_adjustments,
    can_process_refunds: payload.can_process_refunds,
    can_view_reports: payload.can_view_reports,
    can_manage_employees: payload.can_manage_employees,
    can_manage_branches: payload.can_manage_branches,
    can_manage_store: payload.can_manage_store,
    can_manage_promotions: payload.can_manage_promotions,
    can_operate_cash_register: payload.can_operate_cash_register,
    can_record_cash_movements: payload.can_record_cash_movements,
    can_supervise_cash_registers: payload.can_supervise_cash_registers,
    position: payload.position,
    department: payload.department,
    salary: payload.salary,
  };

  // Use upsert to handle re-inviting a previously soft-deleted employee
  return client.storeEmployee.upsert({
    where: { storeId_userId: { storeId: payload.storeId, userId: payload.userId } },
    create: {
      storeId: payload.storeId,
      userId: payload.userId,
      is_active: true,
      ...permissions,
    },
    update: {
      is_active: true,
      fired_at: null,
      hired_at: new Date(),
      ...permissions,
    },
  });
}
