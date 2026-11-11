/**
 * Insert Store Invitation Data Function
 *
 * Creates a new StoreInvitation record with auto-generated token
 * and expiresAt set to 7 days from now.
 *
 * @param payload - Invitation data including email, role, permissions, storeId, invitedByUserId
 * @returns The created StoreInvitation record
 */

import { prisma } from '@/features/core';
import {
  EMPLOYEE_LIMIT_REACHED,
  INVITATION_EXPIRY_DAYS,
} from '@/features/employees/constants/employee-permissions.constants';
import { StoreInvitationStatus } from '@/features/employees/types';
import type { InsertStoreInvitationPayload, StoreInvitation } from '@/features/employees/types';

/**
 * Atomically checks the employee+invitation count and creates the invitation.
 * A PostgreSQL advisory lock on the storeId prevents two concurrent requests
 * from both passing the limit check when only one slot remains.
 */
export async function insertInvitationAtomicData(
  storeId: string,
  payload: InsertStoreInvitationPayload,
  limit: number,
): Promise<StoreInvitation> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITATION_EXPIRY_DAYS);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`employee_limit:${storeId}`}))`;

    const [active, pending] = await Promise.all([
      tx.storeEmployee.count({ where: { storeId, is_active: true } }),
      tx.storeInvitation.count({ where: { storeId, status: StoreInvitationStatus.PENDING } }),
    ]);

    if (active + pending >= limit) {
      throw new Error(EMPLOYEE_LIMIT_REACHED);
    }

    return tx.storeInvitation.create({
      data: {
        storeId: payload.storeId,
        invitedByUserId: payload.invitedByUserId,
        email: payload.email,
        role: payload.role,
        expiresAt,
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
        can_manage_promotions: payload.can_manage_promotions,
        can_operate_cash_register: payload.can_operate_cash_register,
        can_record_cash_movements: payload.can_record_cash_movements,
        can_supervise_cash_registers: payload.can_supervise_cash_registers,
      },
    });
  });
}

export async function insertStoreInvitationData(
  payload: InsertStoreInvitationPayload,
): Promise<StoreInvitation> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITATION_EXPIRY_DAYS);

  return prisma.storeInvitation.create({
    data: {
      storeId: payload.storeId,
      invitedByUserId: payload.invitedByUserId,
      email: payload.email,
      role: payload.role,
      expiresAt,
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
    },
  });
}
