import { getStoreInvitationByTokenData } from '@/features/employees/data/get-store-invitation-by-token.data';
import { insertStoreEmployeeData } from '@/features/employees/data/insert-store-employee.data';
import { cancelStoreInvitationData } from '@/features/employees/data/update-store-invitation.data';
import { acceptStoreInvitationData } from '@/features/employees/data/update-store-invitation.data';
import { getUserBasicInfoData } from '@/features/employees/data/get-user-basic-info.data';
import { StoreInvitationEmail } from '@/features/global/components/email-templates/StoreInvitationEmail';
import { APP_URL } from '@/features/global/components/email-templates/constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';

import { StoreInvitationStatus, type StoreEmployee } from '@prisma/client';
import React from 'react';

export async function acceptInvitationService(
  token: string,
  userId: string,
  userEmail: string,
): Promise<StoreEmployee> {
  const invitation = await getStoreInvitationByTokenData(token);

  if (!invitation) {
    throw new Error('Invitación no encontrada.');
  }

  if (invitation.status !== StoreInvitationStatus.PENDING) {
    throw new Error('La invitación ya fue procesada.');
  }

  if (invitation.expiresAt < new Date()) {
    throw new Error('La invitación ha expirado.');
  }

  if (invitation.store.ownerId === userId) {
    throw new Error('El propietario de la tienda no puede aceptar una invitación como empleado.');
  }

  if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw new Error('Esta invitación fue enviada a otra dirección de email. Iniciá sesión con la cuenta correcta.');
  }

  const employee = await insertStoreEmployeeData({
    storeId: invitation.storeId,
    userId,
    role: invitation.role,
    email: invitation.email,
    can_create_orders: invitation.can_create_orders,
    can_update_orders: invitation.can_update_orders,
    can_create_products: invitation.can_create_products,
    can_update_products: invitation.can_update_products,
    can_manage_stock: invitation.can_manage_stock,
    can_process_refunds: invitation.can_process_refunds,
    can_view_reports: invitation.can_view_reports,
    can_manage_employees: invitation.can_manage_employees,
    can_manage_branches: invitation.can_manage_branches,
    can_manage_store: invitation.can_manage_store,
  });

  await acceptStoreInvitationData(invitation.id);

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

  if (storeOwner?.email) {
    const accepterName = accepterUser?.displayName ?? accepterUser?.username ?? accepterUser?.email ?? 'Alguien';

    sendEmail({
      to: storeOwner.email,
      subject: `${accepterName} aceptó tu invitación para ${invitation.store.name}`,
      react: React.createElement(StoreInvitationEmail, {
        storeName: invitation.store.name,
        inviterName: accepterName,
        role: invitation.role,
        inviteUrl: `${APP_URL}/stores/${invitation.store.subdomain}`,
      }),
    }).catch((e) => console.error('[acceptInvitationService] Owner notification error:', e));
  }

  return employee;
}

export async function declineInvitationService(token: string): Promise<void> {
  const invitation = await getStoreInvitationByTokenData(token);

  if (!invitation) {
    throw new Error('Invitación no encontrada.');
  }

  await cancelStoreInvitationData(invitation.id);
}
