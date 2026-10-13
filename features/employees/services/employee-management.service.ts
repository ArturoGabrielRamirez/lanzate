/**
 * Employee Management Service
 *
 * Business logic for editing and removing store employees.
 */

import {
  softDeleteStoreEmployeeData,
  updateStoreEmployeeData,
} from '@/features/employees/data/update-store-employee.data';
import { cancelPendingInvitationsByUserData } from '@/features/employees/data/update-store-invitation.data';
import type { EditEmployeePayload } from '@/features/employees/types/employee.types';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';

import type { StoreEmployee } from '@prisma/client';

export async function editEmployeeService(
  employeeId: string,
  payload: EditEmployeePayload,
  userId: string,
  storeId: string,
): Promise<StoreEmployee> {
  const updated = await updateStoreEmployeeData(employeeId, payload);

  insertActivityLog({
    userId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_UPDATED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employeeId,
  }).catch((e) => console.error('[editEmployeeService] Log error:', e));

  return updated;
}

export async function removeEmployeeService(
  employeeId: string,
  actorUserId: string,
  storeId: string,
  removedEmployeeUserId: string,
): Promise<void> {
  await softDeleteStoreEmployeeData(employeeId);

  await cancelPendingInvitationsByUserData(removedEmployeeUserId, storeId);

  insertActivityLog({
    userId: actorUserId,
    storeId,
    action: ACTIVITY_ACTIONS.EMPLOYEE_REMOVED,
    entityType: ENTITY_TYPES.EMPLOYEE,
    entityId: employeeId,
  }).catch((e) => console.error('[removeEmployeeService] Log error:', e));
}
