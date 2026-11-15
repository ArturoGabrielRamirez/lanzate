import { CashShiftDetailSkeleton } from '@/features/cash-registers/components/admin/cash-shift-detail-skeleton';
import { ContainerInner } from '@/features/global/components/container';

/**
 * Loading state of the shift detail (stage 13). Its own, so the route doesn't
 * fall back to the parent's skeleton (the registers list).
 */
export default function CashShiftDetailLoading() {
  return (
    <ContainerInner className="flex grow flex-col">
      <CashShiftDetailSkeleton />
    </ContainerInner>
  );
}
