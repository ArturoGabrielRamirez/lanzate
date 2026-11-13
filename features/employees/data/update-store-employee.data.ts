/**
 * Update Store Employee Data Functions
 *
 * updateStoreEmployeeData — updates role, permissions, and HR fields.
 * softDeleteStoreEmployeeData — soft-deletes by setting is_active = false.
 *
 * Both take an optional `tx`: the employee services run them inside the
 * transaction that holds the employee's row locked (cajas spec §4.12).
 */

import { prisma } from '@/features/core';
import type { StoreEmployee } from '@/features/employees/types';
import type { EditEmployeePayload } from '@/features/employees/types/employee.types';

import type { Prisma } from '@prisma/client';


export async function updateStoreEmployeeData(
  id: string,
  payload: EditEmployeePayload,
  tx?: Prisma.TransactionClient,
): Promise<StoreEmployee> {
  const client = tx ?? prisma;
  return client.storeEmployee.update({
    where: { id },
    data: {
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
      position: payload.position ?? null,
      department: payload.department ?? null,
      salary: payload.salary ?? null,
    },
  });
}

export async function softDeleteStoreEmployeeData(
  id: string,
  tx?: Prisma.TransactionClient,
): Promise<StoreEmployee> {
  const client = tx ?? prisma;
  return client.storeEmployee.update({
    where: { id },
    data: {
      is_active: false,
      fired_at: new Date(),
    },
  });
}
