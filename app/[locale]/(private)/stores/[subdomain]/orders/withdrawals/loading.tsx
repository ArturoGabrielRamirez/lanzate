import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout'
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton'
import { WithdrawalRequestsSkeleton } from '@/features/withdrawal-requests/components/withdrawal-requests-skeleton'

/**
 * Same frame as the withdrawal requests page: the toolbar slots (the scope switch and the Orders /
 * Withdrawals switch, no search and no main button) and the table with its footer.
 */
export default function WithdrawalsLoading() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton search={false} primaryAction={false} trailingActions={2} />}>
      <WithdrawalRequestsSkeleton />
    </ListPageLayout>
  )
}
