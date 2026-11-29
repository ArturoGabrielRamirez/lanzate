'use client';

import { CashRegisterListColumnHeader } from '@/features/cash-registers/components/admin/cash-register-list-column-header';
import {
  CASH_REGISTER_LIST_SKELETON_ROWS,
  CASH_REGISTER_ROW_GRID_CLASSNAME,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';

/**
 * Loading state of the cash-registers screen: the page frame with the same
 * toolbar slots (search, the Filters button, the mode badge and "Nueva caja"
 * at the right end), the registers table and the footer.
 */
export function CashRegistersListSkeleton() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton trailingActions={1} />}>
      <ListSkeleton
        header={<CashRegisterListColumnHeader />}
        rows={CASH_REGISTER_LIST_SKELETON_ROWS}
        gridClassName={CASH_REGISTER_ROW_GRID_CLASSNAME}
        columns={5}
        actionButtons={8}
        middleCells={['md:flex', 'md:flex', 'xl:flex']}
        pagination={<ListFooter currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading={true} />}
      />
    </ListPageLayout>
  );
}
