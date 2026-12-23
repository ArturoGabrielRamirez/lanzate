import { getEmployeeActivitySummariesData } from '@/features/employees/data/get-employee-activity-summaries.data';
import type { EmployeeActivitySummary } from '@/features/employees/types';

export async function getEmployeeActivitySummariesService(
  storeId: string,
  userIds: string[],
): Promise<Record<string, EmployeeActivitySummary>> {
  return getEmployeeActivitySummariesData(storeId, userIds);
}
