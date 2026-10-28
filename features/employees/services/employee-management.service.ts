/**
 * Employee Management Service
 *
 * Business logic for editing and removing store employees.
 */

import React from 'react';

import { getEmployeeDiffSnapshotData } from '@/features/employees/data/get-employee-diff-snapshot.data';
import {
  softDeleteStoreEmployeeData,
  updateStoreEmployeeData,
} from '@/features/employees/data/update-store-employee.data';
import { cancelPendingInvitationsByUserData } from '@/features/employees/data/update-store-invitation.data';
import type { EditEmployeePayload } from '@/features/employees/types/employee.types';
import { StoreEmployeeRemovedEmail } from '@/features/global/components/email-templates/StoreEmployeeRemovedEmail';
import { EMPLOYEE_DIFF_FIELDS } from '@/features/global/constants/activity-diff-fields.constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { sendEmail } from '@/features/global/services/email.service';
import { getChangedFields, toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';

import type { StoreEmployee } from '@prisma/client';

export async function editEmployeeService(
  employeeId: string,
  payload: EditEmployeePayload,
  userId: string,
  storeId: string,
): Promise<StoreEmployee> {
  const before = await getEmployeeDiffSnapshotData(employeeId);
  const updated = await updateStoreEmployeeData(employeeId, payload);
  const changed = getChangedFields(before, payload as unknown as Record<string, unknown>, EMPLOYEE_DIFF_FIELDS);

  insertActivityLog({
    userId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_UPDATED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employeeId,
    detail: toFieldsChangedDetail(changed),
  }).catch((e) => console.error('[editEmployeeService] Log error:', e));

  return updated;
}

export async function removeEmployeeService(
  employeeId: string,
  actorUserId: string,
  storeId: string,
  removedEmployeeUserId: string,
  removedEmployeeEmail: string,
  removedEmployeeName: string,
  storeName: string,
  removerName: string,
): Promise<void> {
  await softDeleteStoreEmployeeData(employeeId);

  await cancelPendingInvitationsByUserData(removedEmployeeUserId, storeId);

  sendEmail({
    to: removedEmployeeEmail,
    subject: `Ya no sos parte del equipo de ${storeName}`,
    react: React.createElement(StoreEmployeeRemovedEmail, {
      employeeName: removedEmployeeName,
      storeName,
      removerName,
    }),
  }).catch((e) => console.error('[removeEmployeeService] Email error:', e));

  insertActivityLog({
    userId: actorUserId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_REMOVED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employeeId,
  }).catch((e) => console.error('[removeEmployeeService] Log error:', e));
}
