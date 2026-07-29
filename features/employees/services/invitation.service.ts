/**
 * Invitation Service
 *
 * Business logic for managing store invitations.
 * Enforces account limits, sends emails, and logs activity.
 */

import { countStoreEmployeesData } from '@/features/employees/data/count-store-employees.data';
import { insertStoreInvitationData } from '@/features/employees/data/insert-store-invitation.data';
import {
  cancelStoreInvitationData,
  resendStoreInvitationData,
} from '@/features/employees/data/update-store-invitation.data';
import type { InviteEmployeePayload } from '@/features/employees/types/employee.types';
import { StoreInvitationEmail } from '@/features/global/components/email-templates/StoreInvitationEmail';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { APP_URL } from '@/features/global/components/email-templates/constants';
import { hasReachedEmployeesPerStoreLimit } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

import { AccountType, type StoreInvitation } from '@prisma/client';
import React from 'react';

export async function sendInvitationService(
  storeId: string,
  storeName: string,
  inviterName: string,
  inviterUserId: string,
  payload: InviteEmployeePayload,
): Promise<StoreInvitation> {
  const currentCount = await countStoreEmployeesData(storeId);

  const subscription = await getUserSubscriptionData(inviterUserId);
  const accountType = subscription?.accountType ?? AccountType.FREE;

  if (hasReachedEmployeesPerStoreLimit(accountType, currentCount)) {
    throw new Error(
      accountType === AccountType.FREE
        ? 'Tu plan gratuito permite máximo 1 empleado por tienda. Actualizá a PRO para agregar más.'
        : 'Has alcanzado el límite de empleados para esta tienda.',
    );
  }

  const invitation = await insertStoreInvitationData({
    ...payload,
    storeId,
    invitedByUserId: inviterUserId,
  });

  const inviteUrl = `${APP_URL}/invite/${invitation.token}`;

  sendEmail({
    to: payload.email,
    subject: `${inviterName} te invitó a colaborar en ${storeName}`,
    react: React.createElement(StoreInvitationEmail, {
      storeName,
      inviterName,
      role: payload.role,
      inviteUrl,
    }),
  }).catch((e) => console.error('[sendInvitationService] Email send error:', e));

  insertActivityLog({
    userId: inviterUserId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_INVITED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: invitation.id,
  }).catch((e) => console.error('[sendInvitationService] Log error:', e));

  return invitation;
}

export async function cancelInvitationService(
  invitationId: string,
  userId: string,
  storeId: string,
): Promise<void> {
  await cancelStoreInvitationData(invitationId);

  insertActivityLog({
    userId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_CANCELLED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: invitationId,
  }).catch((e) => console.error('[cancelInvitationService] Log error:', e));
}

export async function resendInvitationService(
  invitationId: string,
  storeName: string,
  inviterName: string,
  inviteeEmail: string,
  role: 'MANAGER' | 'EMPLOYEE',
  token: string,
): Promise<void> {
  await resendStoreInvitationData(invitationId);

  const inviteUrl = `${APP_URL}/invite/${token}`;

  sendEmail({
    to: inviteeEmail,
    subject: `${inviterName} te invitó a colaborar en ${storeName}`,
    react: React.createElement(StoreInvitationEmail, {
      storeName,
      inviterName,
      role,
      inviteUrl,
    }),
  }).catch((e) => console.error('[resendInvitationService] Email send error:', e));
}
