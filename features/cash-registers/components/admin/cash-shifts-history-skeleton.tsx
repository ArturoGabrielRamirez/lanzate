import { CashShiftHistoryColumnHeader } from '@/features/cash-registers/components/admin/cash-shift-history-column-header';
import {
  CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME,
  CASH_SHIFT_HISTORY_SKELETON_ROWS,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import { CASH_SHIFT_HISTORY_PAGE_SIZE } from '@/features/cash-registers/constants/cash-registers.constants';
import type { CashShiftsHistorySkeletonProps } from '@/features/cash-registers/types/cash-registers.types';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';

/**
 * Loading state of the "Historial de turnos" page: the page frame with the
 * same toolbar slots (search, the Filters button and "Exportar CSV"), the
 * shifts table and the footer. The history itself shows only the table and
 * the footer on its first read (`toolbar` off), since its toolbar is already there.
 */
export function CashShiftsHistorySkeleton({ toolbar = true, pageSize = CASH_SHIFT_HISTORY_PAGE_SIZE }: CashShiftsHistorySkeletonProps) {
  const list = (
    <ListSkeleton
      header={<CashShiftHistoryColumnHeader />}
      rows={CASH_SHIFT_HISTORY_SKELETON_ROWS}
      gridClassName={CASH_SHIFT_HISTORY_ROW_GRID_CLASSNAME}
      columns={6}
      actionButtons={2}
      middleCells={['md:flex', 'xl:flex', 'xl:flex', 'md:flex']}
      pagination={<ListFooter currentPage={1} pageSize={pageSize} totalItems={0} isLoading />}
    />
  );

  if (!toolbar) return list;

  return <ListPageLayout toolbar={<ListToolbarSkeleton primaryAction={false} trailingActions={1} />}>{list}</ListPageLayout>;
}
