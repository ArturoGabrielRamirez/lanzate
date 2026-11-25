import { CashShiftHistoryColumnHeader } from '@/features/cash-registers/components/admin/cash-shift-history-column-header';
import {
  CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME,
  CASH_SHIFT_HISTORY_SKELETON_ROWS,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import { CASH_SHIFT_HISTORY_PAGE_SIZE } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashShiftsHistorySkeletonProps } from '@/features/cash-registers/types/cash-registers.types';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';

/**
 * Loading state of the "Historial de turnos" page: its filter row (search and
 * the Filters button) and the shifts table with its paginator. The history
 * itself shows it without the row on its first read, since the row is already
 * there.
 */
export function CashShiftsHistorySkeleton({ toolbar = true, pageSize = CASH_SHIFT_HISTORY_PAGE_SIZE }: CashShiftsHistorySkeletonProps) {
  return (
    <div className="flex grow flex-col gap-4">
      {toolbar && <ListToolbarSkeleton primaryAction={false} />}
      <ListSkeleton
        header={<CashShiftHistoryColumnHeader />}
        rows={CASH_SHIFT_HISTORY_SKELETON_ROWS}
        gridClassName={CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME}
        columns={6}
        actionButtons={1}
        middleCells={['md:flex', 'xl:flex', 'xl:flex', 'md:flex']}
        pagination={<ListPagination currentPage={1} pageSize={pageSize} totalItems={0} isLoading />}
      />
    </div>
  );
}
