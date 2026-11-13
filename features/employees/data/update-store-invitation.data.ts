/**
 * Update Store Invitation Data Functions
 *
 * cancelStoreInvitationData — sets status to CANCELLED.
 * cancelPendingStoreInvitationData — sets status to CANCELLED only if still PENDING; returns the row count.
 * acceptStoreInvitationData — sets status to ACCEPTED and acceptedAt to now.
 * resendStoreInvitationData — resets expiresAt to 7 days from now (status stays PENDING).
 */

import { prisma } from '@/features/core';
import { INVITATION_EXPIRY_DAYS } from '@/features/employees/constants/employee-permissions.constants';
import { StoreInvitationStatus, type StoreInvitation } from '@/features/employees/types';

import type { Prisma } from '@prisma/client';

export async function cancelStoreInvitationData(id: string): Promise<StoreInvitation> {
  return prisma.storeInvitation.update({
    where: { id },
    data: {
      status: StoreInvitationStatus.CANCELLED,
    },
  });
}

/**
 * Cancels the invitation ONLY if it is still PENDING, and returns how many
 * rows changed (0 or 1). Used after an acceptance is rejected because the
 * person is already an active employee (cajas spec §4.12, T27): if the same
 * invitation was accepted twice at once, the first accept left it ACCEPTED
 * and this must not overwrite it — which the unconditional
 * `cancelStoreInvitationData` would.
 */
export async function cancelPendingStoreInvitationData(id: string): Promise<number> {
  const result = await prisma.storeInvitation.updateMany({
    where: { id, status: StoreInvitationStatus.PENDING },
    data: { status: StoreInvitationStatus.CANCELLED },
  });
  return result.count;
}

export async function acceptStoreInvitationData(
  id: string,
  tx?: Prisma.TransactionClient,
): Promise<StoreInvitation> {
  const client = tx ?? prisma;
  // Conditional on PENDING so a double accept fails (P2025) instead of silently succeeding.
  return client.storeInvitation.update({
    where: { id, status: StoreInvitationStatus.PENDING },
    data: {
      status: StoreInvitationStatus.ACCEPTED,
      acceptedAt: new Date(),
    },
  });
}

export async function cancelPendingInvitationsByUserData(userId: string, storeId: string): Promise<void> {
  await prisma.storeInvitation.updateMany({
    where: { invitedByUserId: userId, storeId, status: StoreInvitationStatus.PENDING },
    data: { status: StoreInvitationStatus.CANCELLED },
  });
}

export async function resendStoreInvitationData(id: string): Promise<StoreInvitation> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + INVITATION_EXPIRY_DAYS);

  return prisma.storeInvitation.update({
    where: { id },
    data: {
      expiresAt,
    },
  });
}
