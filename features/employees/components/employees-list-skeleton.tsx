'use client';

import { EmployeeListColumnHeader } from '@/features/employees/components/employee-list-column-header';
import {
  EMPLOYEE_DEFAULT_PAGE_SIZE,
  EMPLOYEE_LIST_SKELETON_ROWS,
  EMPLOYEE_ROW_GRID_CLASSNAME,
} from '@/features/employees/constants';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/** Loading state of the employees page: the search and invite buttons, then the table and its pagination. */
export function EmployeesListSkeleton() {
  return (
    <div aria-hidden="true" className="flex grow flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-9 flex-1 rounded-[4px] md:w-55 md:flex-none" />
        <Skeleton className="h-9 w-40 rounded-[4px]" />
      </div>
      <ListSkeleton
        header={<EmployeeListColumnHeader />}
        rows={EMPLOYEE_LIST_SKELETON_ROWS}
        gridClassName={EMPLOYEE_ROW_GRID_CLASSNAME}
        columns={5}
        actionButtons={1}
        middleCells={['md:flex', 'md:flex', 'xl:flex']}
        pagination={
          <ListPagination
            currentPage={1}
            pageSize={EMPLOYEE_DEFAULT_PAGE_SIZE}
            totalItems={0}
            isLoading={true}
          />
        }
      />
    </div>
  );
}
