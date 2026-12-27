import { EmployeeListColumnHeader } from '@/features/employees/components/employee-list-column-header';
import {
  EMPLOYEE_DEFAULT_PAGE_SIZE,
  EMPLOYEE_LIST_SKELETON_ROWS,
  EMPLOYEE_ROW_GRID_CLASSNAME,
} from '@/features/employees/constants';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';

/** Loading state of the employees page: the page frame with the toolbar (search, Filters, invite), the table and the footer. */
export function EmployeesListSkeleton() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton />}>
      <ListSkeleton
        header={<EmployeeListColumnHeader />}
        rows={EMPLOYEE_LIST_SKELETON_ROWS}
        gridClassName={EMPLOYEE_ROW_GRID_CLASSNAME}
        columns={5}
        actionButtons={3}
        middleCells={['md:flex', 'md:flex', 'xl:flex']}
        pagination={
          <ListFooter currentPage={1} pageSize={EMPLOYEE_DEFAULT_PAGE_SIZE} totalItems={0} isLoading={true} />
        }
      />
    </ListPageLayout>
  );
}
