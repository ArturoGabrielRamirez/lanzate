'use client';

/**
 * EmployeesTable Component
 *
 * One list with the store's employees and its pending invitations (an
 * invitation row says "Pendiente" in the status column), paginated on the
 * client. The page filters the rows before passing them.
 */

import { parseAsInteger, useQueryStates } from 'nuqs';
import { useMemo } from 'react';

import { EmployeeCardRow } from '@/features/employees/components/employee-card-row';
import { EmployeeListColumnHeader } from '@/features/employees/components/employee-list-column-header';
import { InvitationCardRow } from '@/features/employees/components/invitation-card-row';
import { EMPLOYEE_DEFAULT_PAGE_SIZE } from '@/features/employees/constants';
import type { EmployeesTableProps } from '@/features/employees/types';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';

export function EmployeesTable({ rows, subdomain, isOwner, currentUserId }: EmployeesTableProps) {
  const [searchParams, setSearchParams] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(EMPLOYEE_DEFAULT_PAGE_SIZE),
    },
    { shallow: false },
  );

  // Clamp defensively (not via effect) so a stale page number left over from
  // a bigger search result set never renders an empty page.
  const totalPages = Math.max(1, Math.ceil(rows.length / searchParams.pageSize));
  const currentPage = Math.min(searchParams.page, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * searchParams.pageSize;
    return rows.slice(start, start + searchParams.pageSize);
  }, [rows, currentPage, searchParams.pageSize]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setSearchParams({ page: newPage });
  };

  const handlePageSizeChange = (newSize: string) => {
    setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
  };

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <div className="grow">
        <IndustrialTableShell>
          <EmployeeListColumnHeader />
          <div className="flex flex-col divide-y divide-border">
            {paginatedRows.map((row) =>
              // The wrapper carries the divider: IndustrialTableRow's border-0 would cancel it
              row.kind === 'employee' ? (
                <div key={row.employee.id}>
                  <EmployeeCardRow
                    employee={row.employee}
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
      </div>
      <ListPagination
        currentPage={currentPage}
        pageSize={searchParams.pageSize}
        totalItems={rows.length}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}
