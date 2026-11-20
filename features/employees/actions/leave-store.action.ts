'use server';

import { revalidatePath } from 'next/cache';
import React from 'react';

import { requireAuth } from '@/features/auth/utils';
import {
  CASH_REGISTERS_SCREEN_ROUTE_PATTERN,
  CASH_SHIFT_DETAIL_ROUTE_PATTERN,
} from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { getStoreEmployeeByIdData } from '@/features/employees/data/get-store-employee-by-id.data';
import { cancelPendingInvitationsByUserData } from '@/features/employees/data/update-store-invitation.data';
import { leaveStoreService } from '@/features/employees/services/employee-management.service';
import { APP_URL } from '@/features/global/components/email-templates/constants';
import { StoreEmployeeLeftEmail } from '@/features/global/components/email-templates/StoreEmployeeLeftEmail';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function leaveStoreAction(employeeId: string, subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const employee = await getStoreEmployeeByIdData(employeeId);
    if (!employee) throw new Error('errors.employees.notFound');

    // Can only leave your own record.
    if (employee.userId !== dbUser.id) throw new Error('errors.employees.unauthorized');

    // Verifies store is active (not closed/disabled).
    await requireStoreAccessForAction(employee.storeId, dbUser.id);

    // One transaction: locks the employee row and closes their open cash shift
    // without a count before deactivating (cajas spec §4.12, "Renunciar").
    await leaveStoreService(employeeId, employee.storeId, dbUser.id);
    await cancelPendingInvitationsByUserData(dbUser.id, employee.storeId);

    const leaverName = dbUser.displayName ?? dbUser.username ?? dbUser.email;
    const storeUrl = `${APP_URL}/stores/${subdomain}/operations/employees`;

    if (employee.store.owner.email) {
      sendEmail({
        to: employee.store.owner.email,
        subject: `${leaverName} renunció al equipo de ${employee.store.name}`,
        react: React.createElement(StoreEmployeeLeftEmail, {
          leaverName,
          storeName: employee.store.name,
          storeUrl,
        }),
      }).catch((e) => console.error('[leaveStoreAction] Email error:', e));
    }

    insertActivityLog({
      userId: dbUser.id,
      storeId: employee.storeId,
      action: ACTIVITY_ACTIONS.EMPLOYEE_REMOVED,
      entityType: ENTITY_TYPES.EMPLOYEE,
      entityId: employeeId,
    }).catch((e) => console.error('[leaveStoreAction] Log error:', e));

    revalidatePath(`/stores/${subdomain}/operations/employees`);
    revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');
    // Stage 13: closing a shift (counted or not) changes its detail
    revalidatePath(CASH_SHIFT_DETAIL_ROUTE_PATTERN, 'page');

    return formatSuccess('success.employees.left', null);
  });
}
