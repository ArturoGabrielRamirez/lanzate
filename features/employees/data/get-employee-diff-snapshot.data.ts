import { prisma } from '@/features/core';

/** The employee fields an edit can change (role, permissions, position, department), as they are now. */
export async function getEmployeeDiffSnapshotData(id: string) {
  return prisma.storeEmployee.findUnique({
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
