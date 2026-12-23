'use client';

/**
 * EmployeesTable Component
 *
 * One list with the store's employees and its pending invitations (an
 * invitation row says "Pendiente" in the status column). The page filters and
 * paginates the rows before passing them (the footer lives in the page layout).
 */

import { EmployeeCardRow } from '@/features/employees/components/employee-card-row';
import { EmployeeListColumnHeader } from '@/features/employees/components/employee-list-column-header';
import { InvitationCardRow } from '@/features/employees/components/invitation-card-row';
import type { EmployeesTableProps } from '@/features/employees/types';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';

export function EmployeesTable({ rows, subdomain, isOwner, currentUserId, summaries = {} }: EmployeesTableProps) {
  return (
    <IndustrialTableShell>
      <EmployeeListColumnHeader />
      <div className="flex flex-col divide-y divide-border">
        {rows.map((row) =>
          // The wrapper carries the divider: IndustrialTableRow's border-0 would cancel it
          row.kind === 'employee' ? (
            <div key={row.employee.id}>
              <EmployeeCardRow
                employee={row.employee}
                summary={summaries[row.employee.userId] ?? { lastLoginAt: null, recentShifts: [] }}
                subdomain={subdomain}
                isOwner={isOwner}
                isSelf={row.employee.userId === currentUserId}
              />
            </div>
          ) : (
            <div key={row.invitation.id}>
              <InvitationCardRow invitation={row.invitation} subdomain={subdomain} />
            </div>
          ),
        )}
      </div>
    </IndustrialTableShell>
  );
}
