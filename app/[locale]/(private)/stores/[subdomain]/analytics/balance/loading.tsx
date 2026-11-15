import { BalanceSkeleton } from '@/features/cash-registers/components/balance/balance-skeleton';
import { ContainerInner } from '@/features/global/components/container';

/**
 * Loading state of the balance (stage 17). Its own, so the route doesn't fall
 * back to the parent's skeleton (the Analíticas dashboard).
 */
export default function BalanceLoading() {
  return (
    <ContainerInner className="flex grow flex-col">
      <BalanceSkeleton />
    </ContainerInner>
  );
}
