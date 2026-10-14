'use client';

/**
 * EmployeesTable Component
 *
 * Displays active store employees as a list of card rows, matching the
 * visual language used by products/orders/branches (BaseSurface column
 * header + BaseCard rows) instead of the generic DataTable primitive.
 */

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, useQueryStates } from 'nuqs';
import { useMemo } from 'react';

import { EmployeeCardRow } from '@/features/employees/components/employee-card-row';
import { EmployeeListColumnHeader } from '@/features/employees/components/employee-list-column-header';
import { EMPLOYEE_DEFAULT_PAGE_SIZE } from '@/features/employees/constants';
import type { EmployeesTableProps } from '@/features/employees/types';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { Item } from '@/features/global/components/item/item';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';

export function EmployeesTable({ employees, storeId: _storeId, subdomain, isOwner, currentUserId }: EmployeesTableProps) {
  const t = useTranslations('store.employees');

  const [searchParams, setSearchParams] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(EMPLOYEE_DEFAULT_PAGE_SIZE),
    },
    { shallow: false },
  );

  // Clamp defensively (not via effect) so a stale page number left over from
  // a bigger search result set never renders an empty page.
  const totalPages = Math.max(1, Math.ceil(employees.length / searchParams.pageSize));
  const currentPage = Math.min(searchParams.page, totalPages);

  const paginatedEmployees = useMemo(() => {
    const start = (currentPage - 1) * searchParams.pageSize;
    return employees.slice(start, start + searchParams.pageSize);
  }, [employees, currentPage, searchParams.pageSize]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setSearchParams({ page: newPage });
  };

  const handlePageSizeChange = (newSize: string) => {
    setSearchParams({ pageSize: parseInt(newSize, 10), page: 1 });
  };

  if (employees.length === 0) {
    return (
      <Item
        className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
        variant="default"
        layout="vertical"
        icon={<Users className="h-4 w-4" />}
        label={t('noActiveEmployees')}
        iconVariant="primary"
        size="lg"
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 grow">
      <div className="grow">
        <IndustrialTableShell>
          <EmployeeListColumnHeader />
          <div className="flex flex-col divide-y divide-border">
            {paginatedEmployees.map((employee) => (
              <EmployeeCardRow key={employee.id} employee={employee} subdomain={subdomain} isOwner={isOwner} isSelf={employee.userId === currentUserId} />
            ))}
          </div>
        </IndustrialTableShell>
      </div>
      <ListPagination
        currentPage={currentPage}
        pageSize={searchParams.pageSize}
        totalItems={employees.length}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
}
