import { ContainerInner } from '@/features/global/components/container'
import { WithdrawalRequestsSkeleton } from '@/features/withdrawal-requests/components/withdrawal-requests-skeleton'

/** Same frame as the withdrawal requests page: the list shows its own loading state. */
export default function WithdrawalsLoading() {
  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <WithdrawalRequestsSkeleton />
    </ContainerInner>
  )
}
