import { ListFooter } from '@/features/global/components/list-footer/list-footer'
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton'
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants'
import { WithdrawalRequestColumnHeader } from '@/features/withdrawal-requests/components/withdrawal-request-column-header'
import {
  WITHDRAWAL_ROW_GRID_CLASSNAME,
  WITHDRAWAL_SKELETON_ROWS,
} from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'

/**
 * Loading state of the withdrawal requests list: the same table and footer as the loaded one (the
 * route's loading.tsx adds the toolbar skeleton). The row draws its one action button: view.
 */
export function WithdrawalRequestsSkeleton() {
  return (
    <ListSkeleton
      header={<WithdrawalRequestColumnHeader />}
      rows={WITHDRAWAL_SKELETON_ROWS}
      gridClassName={WITHDRAWAL_ROW_GRID_CLASSNAME}
      columns={5}
      actionButtons={1}
      middleCells={['xl:flex', 'md:flex', 'md:flex']}
      pagination={<ListFooter currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading />}
    />
  )
}
