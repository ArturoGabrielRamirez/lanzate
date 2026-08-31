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
import type { InviteEmployeePayload } from '@/features/employees/types/employee.types';

import type { StoreInvitation } from '@/features/employees/types';

const INVITATION_EXPIRY_DAYS = 7;

interface InsertStoreInvitationPayload extends InviteEmployeePayload {
  storeId: string;
  invitedByUserId: string;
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
      can_process_refunds: payload.can_process_refunds,
      can_view_reports: payload.can_view_reports,
      can_manage_employees: payload.can_manage_employees,
      can_manage_branches: payload.can_manage_branches,
      can_manage_store: payload.can_manage_store,
    },
  });
}
