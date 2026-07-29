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

import type { StoreInvitation } from '@prisma/client';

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
    },
  });
}
