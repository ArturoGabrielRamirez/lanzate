import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton'
import { ListPagination } from '@/features/global/components/pagination/list-pagination'
import { WithdrawalRequestColumnHeader } from '@/features/withdrawal-requests/components/withdrawal-request-column-header'
import {
  WITHDRAWAL_LIST_PAGE_SIZE,
  WITHDRAWAL_ROW_GRID_CLASSNAME,
  WITHDRAWAL_SKELETON_ROWS,
} from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'

/** Loading state of the withdrawal requests list: the same table and paginator as the loaded one. */
export function WithdrawalRequestsSkeleton() {
  return (
    <ListSkeleton
      header={<WithdrawalRequestColumnHeader />}
      rows={WITHDRAWAL_SKELETON_ROWS}
      gridClassName={WITHDRAWAL_ROW_GRID_CLASSNAME}
      columns={5}
      actionButtons={1}
      middleCells={['xl:flex', 'md:flex', 'md:flex']}
      pagination={<ListPagination currentPage={1} pageSize={WITHDRAWAL_LIST_PAGE_SIZE} totalItems={0} isLoading />}
    />
  )
}
