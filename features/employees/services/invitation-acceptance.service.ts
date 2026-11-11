import { StoreInvitationStatus, type StoreEmployee } from '@prisma/client';
import React from 'react';

import { prisma } from '@/features/core';
import { EMPLOYEE_UNKNOWN_NAME_FALLBACK } from '@/features/employees/constants/employee-permissions.constants';
import { getStoreInvitationByTokenData } from '@/features/employees/data/get-store-invitation-by-token.data';
import { getUserBasicInfoData } from '@/features/employees/data/get-user-basic-info.data';
import { insertStoreEmployeeData } from '@/features/employees/data/insert-store-employee.data';
import { acceptStoreInvitationData, cancelStoreInvitationData } from '@/features/employees/data/update-store-invitation.data';
import { APP_URL } from '@/features/global/components/email-templates/constants';
import { StoreInvitationAcceptedEmail } from '@/features/global/components/email-templates/StoreInvitationAcceptedEmail';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { createNotificationData } from '@/features/notifications/data/create-notification.data';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';


export async function acceptInvitationService(
  token: string,
  userId: string,
  userEmail: string,
): Promise<StoreEmployee> {
  const invitation = await getStoreInvitationByTokenData(token);

  if (!invitation) {
    throw new Error('errors.employees.invitationNotFound');
  }

  if (invitation.status !== StoreInvitationStatus.PENDING) {
    throw new Error('errors.employees.invitationAlreadyProcessed');
  }

  if (invitation.expiresAt < new Date()) {
    throw new Error('errors.employees.invitationExpired');
  }

  if (invitation.store.ownerId === userId) {
    throw new Error('errors.employees.cannotInviteSelf');
  }

  if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw new Error('errors.employees.emailMismatch');
  }

  // Checked here (not in the action) because the invitee isn't a store
  // member yet — there's no accessContext to resolve storeId from before
  // this point. This is the step that actually creates the StoreEmployee
  // row, so it gets the same freeze as inviting/resending
  // (docs/account-store-branch-lifecycle.md §7).
  if (await isStoreOwnerPendingDeletionData(invitation.storeId, userId)) {
    throw new Error('errors.employees.ownerPendingDeletion');
  }

  // Employee creation and invitation status must succeed or fail together: the
  // accept update is conditional on PENDING, so a concurrent second accept rolls back.
  const employee = await prisma.$transaction(async (tx) => {
    const created = await insertStoreEmployeeData({
      storeId: invitation.storeId,
      userId,
      role: invitation.role,
      email: invitation.email,
      can_create_orders: invitation.can_create_orders,
      can_update_orders: invitation.can_update_orders,
      can_create_products: invitation.can_create_products,
      can_update_products: invitation.can_update_products,
      can_manage_stock: invitation.can_manage_stock,
      can_approve_batch_adjustments: invitation.can_approve_batch_adjustments,
      can_process_refunds: invitation.can_process_refunds,
      can_view_reports: invitation.can_view_reports,
      can_manage_employees: invitation.can_manage_employees,
      can_manage_branches: invitation.can_manage_branches,
      can_manage_store: invitation.can_manage_store,
      can_manage_promotions: invitation.can_manage_promotions,
      can_operate_cash_register: invitation.can_operate_cash_register,
      can_record_cash_movements: invitation.can_record_cash_movements,
      can_supervise_cash_registers: invitation.can_supervise_cash_registers,
    }, tx);
    await acceptStoreInvitationData(invitation.id, tx);
    return created;
  });

  insertActivityLog({
    userId,
    storeId: invitation.storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_ACCEPTED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employee.id,
  }).catch((e) => console.error('[acceptInvitationService] Log error:', e));

  const [storeOwner, accepterUser] = await Promise.all([
    getUserBasicInfoData(invitation.store.ownerId),
    getUserBasicInfoData(userId),
  ]);

  const accepterName = accepterUser?.displayName ?? accepterUser?.username ?? accepterUser?.email ?? EMPLOYEE_UNKNOWN_NAME_FALLBACK;
  const notifPayload = { accepterName, storeName: invitation.store.name };

  if (storeOwner?.email) {
    sendEmail({
      to: storeOwner.email,
      subject: `${accepterName} aceptó tu invitación para ${invitation.store.name}`,
      react: React.createElement(StoreInvitationAcceptedEmail, {
        storeName: invitation.store.name,
        accepterName,
        role: invitation.role,
        storeUrl: `${APP_URL}/stores/${invitation.store.subdomain}`,
      }),
    }).catch((e) => console.error('[acceptInvitationService] Owner notification error:', e));
  }

  // Notify store owner and the accepter
  createNotificationData(invitation.store.ownerId, 'EMPLOYEE_INVITE_ACCEPTED', notifPayload)
    .catch((e) => console.error('[acceptInvitationService] Owner account notification error:', e));
  createNotificationData(userId, 'ADDED_TO_STORE', { storeName: invitation.store.name })
    .catch((e) => console.error('[acceptInvitationService] Employee account notification error:', e));

  return employee;
}

export async function declineInvitationService(token: string, userId: string, userEmail: string): Promise<void> {
  const invitation = await getStoreInvitationByTokenData(token);

  if (!invitation) {
    throw new Error('errors.employees.invitationNotFound');
  }

  if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw new Error('errors.employees.emailMismatch');
  }

  await cancelStoreInvitationData(invitation.id);

  const declinerUser = await getUserBasicInfoData(userId);
  const declinerName = declinerUser?.displayName ?? declinerUser?.username ?? declinerUser?.email ?? EMPLOYEE_UNKNOWN_NAME_FALLBACK;

  createNotificationData(invitation.store.ownerId, 'EMPLOYEE_INVITE_REJECTED', {
    accepterName: declinerName,
    storeName: invitation.store.name,
  }).catch((e) => console.error('[declineInvitationService] Account notification error:', e));
}
