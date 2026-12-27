'use server';

import { requireAuth } from '@/features/auth/utils';
import { getEmployeeActivitySummariesService } from '@/features/employees/services/get-employee-activity-summaries.service';
import type { EmployeeActivitySummary } from '@/features/employees/types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

export async function getEmployeeActivitySummariesAction(storeId: string, userIds: string[]) {
  return actionWrapper<Record<string, EmployeeActivitySummary>>(async () => {
    const { dbUser } = await requireAuth();
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_employees');

    const summaries = await getEmployeeActivitySummariesService(storeId, userIds);
    return formatSuccess('employees.activityFetched', summaries);
  });
}
