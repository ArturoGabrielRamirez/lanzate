import { prisma } from '@/features/core';

import type { Prisma } from '@prisma/client';

/**
 * The employee fields an edit can change (role, permissions, position, department), as they are now.
 * With `tx`, the read happens inside the caller's transaction (under the employee's row lock, cajas spec §4.12).
 */
export async function getEmployeeDiffSnapshotData(id: string, tx?: Prisma.TransactionClient) {
  const client = tx ?? prisma;
  return client.storeEmployee.findUnique({
    where: { id },
    select: {
      role: true, position: true, department: true,
      can_create_orders: true, can_update_orders: true, can_create_products: true, can_update_products: true,
      can_manage_stock: true, can_approve_batch_adjustments: true, can_process_refunds: true,
      can_view_reports: true, can_manage_employees: true, can_manage_branches: true,
      can_manage_store: true, can_manage_promotions: true,
      can_operate_cash_register: true, can_record_cash_movements: true, can_supervise_cash_registers: true,
    },
  });
}
