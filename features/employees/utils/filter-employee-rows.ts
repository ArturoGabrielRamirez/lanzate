import type {
  EmployeeListFilters,
  EmployeeListRow,
  StoreEmployeeWithUser,
  StoreInvitationWithInviter,
} from '@/features/employees/types';

/** Employees first, then the pending invitations, as the two lists used to show. */
export function buildEmployeeListRows(
  employees: StoreEmployeeWithUser[],
  invitations: StoreInvitationWithInviter[],
): EmployeeListRow[] {
  return [
    ...employees.map((employee) => ({ kind: 'employee' as const, employee })),
    ...invitations.map((invitation) => ({ kind: 'invitation' as const, invitation })),
  ];
}

function matchesSearch(row: EmployeeListRow, query: string): boolean {
  if (row.kind === 'invitation') return row.invitation.email.toLowerCase().includes(query);
  const name = row.employee.user.displayName ?? row.employee.user.username ?? '';
  return name.toLowerCase().includes(query) || row.employee.user.email.toLowerCase().includes(query);
}

function matchesStatus(row: EmployeeListRow, status: EmployeeListFilters['status']): boolean {
  if (!status) return true;
  if (status === 'pending') return row.kind === 'invitation';
  if (row.kind === 'invitation') return false;
  return status === 'active' ? row.employee.is_active : !row.employee.is_active;
}

/**
 * Filters the employees list on the client: search by name or email (an invitation by its
 * email), role, and status (active or inactive employee, or pending invitation).
 */
export function filterEmployeeRows(
  rows: EmployeeListRow[],
  { search = '', role = '', status = '' }: EmployeeListFilters,
): EmployeeListRow[] {
  const query = search.trim().toLowerCase();
  return rows.filter((row) => {
    if (query && !matchesSearch(row, query)) return false;
    const rowRole = row.kind === 'employee' ? row.employee.role : row.invitation.role;
    if (role && rowRole !== role) return false;
    return matchesStatus(row, status);
  });
}
