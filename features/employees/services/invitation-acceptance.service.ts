import { StoreInvitationStatus, type StoreEmployee } from '@prisma/client';
import React from 'react';

import {
  lockEmployeeAcceptanceAdvisoryData,
  lockStoreEmployeeByUserForCashData,
  lockStoreForCashData,
} from '@/features/cash-registers/data/cash-locks.data';
import { prisma } from '@/features/core';
import { EMPLOYEE_UNKNOWN_NAME_FALLBACK } from '@/features/employees/constants/employee-permissions.constants';
import { getStoreInvitationByTokenData } from '@/features/employees/data/get-store-invitation-by-token.data';
import { getUserBasicInfoData } from '@/features/employees/data/get-user-basic-info.data';
import { insertStoreEmployeeData } from '@/features/employees/data/insert-store-employee.data';
import {
  acceptStoreInvitationData,
  cancelPendingStoreInvitationData,
  cancelStoreInvitationData,
} from '@/features/employees/data/update-store-invitation.data';
import { APP_URL } from '@/features/global/components/email-templates/constants';
import { StoreInvitationAcceptedEmail } from '@/features/global/components/email-templates/StoreInvitationAcceptedEmail';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { createNotificationData } from '@/features/notifications/data/create-notification.data';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';

/** Message key thrown when an ACTIVE employee of the store accepts another invitation to it (cajas spec §4.12, T27). */
const EMPLOYEE_ALREADY_MEMBER_ERROR = 'errors.employees.alreadyMember';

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
  //
  // Lock order (cajas spec §4.0, "Aceptar una invitación"; JSDoc of
  // cash-locks.data.ts): store KEY SHARE → advisory
  // employee_accept:<storeId>:<userId> → employee NO KEY UPDATE by store and
  // user → upsert. An ACTIVE employee is rejected (§4.12, T27): the upsert
  // would overwrite their permissions without going through
  // editEmployeeService. An inactive row, or no row, goes on as before. The
  // advisory comes BEFORE the SELECT: someone who was never an employee has no
  // row to lock, and a second acceptance of the same person has to wait for
  // the first to commit to see the row it left.
  let employee: StoreEmployee;
  try {
    employee = await acceptInvitationTransaction(invitation, userId);
  } catch (error) {
    // Only for the "already a member" rejection, and only now that the
    // transaction rolled back: in a separate statement, the invitation stops
    // being PENDING so it no longer takes a seat of the employee limit.
    // Conditional on PENDING — a double accept of this same invitation left it
    // ACCEPTED, and that must stay. If this fails, the invitee still gets
    // `alreadyMember` (the invitation expires on its own, as before).
    if (error instanceof Error && error.message === EMPLOYEE_ALREADY_MEMBER_ERROR) {
      try {
        await cancelPendingStoreInvitationData(invitation.id);
      } catch (cancelError) {
        console.error('[acceptInvitationService] Cancel rejected invitation error:', cancelError);
      }
    }
    throw error;
  }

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

/** The acceptance transaction: locks, the "already an active employee" rejection, employee upsert, invitation → ACCEPTED. */
async function acceptInvitationTransaction(
  invitation: NonNullable<Awaited<ReturnType<typeof getStoreInvitationByTokenData>>>,
  userId: string,
): Promise<StoreEmployee> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

    await lockStoreForCashData(tx, invitation.storeId);
    await lockEmployeeAcceptanceAdvisoryData(tx, invitation.storeId, userId);

    const existing = await lockStoreEmployeeByUserForCashData(tx, invitation.storeId, userId);
    if (existing?.isActive) throw new Error(EMPLOYEE_ALREADY_MEMBER_ERROR);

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
  }, STOCK_TRANSACTION_OPTIONS);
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
