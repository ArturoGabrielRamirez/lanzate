import type { EmployeeRowStatus } from '@/features/employees/types/employee-status.types';
import type { StatusTone } from '@/features/global/types/status-badge.types';

/** Tone of the status badge of each state of the employees list. */
export const EMPLOYEE_STATUS_TONE: Record<EmployeeRowStatus, StatusTone> = {
  active: 'success',
  inactive: 'muted',
  pending: 'warning',
};
