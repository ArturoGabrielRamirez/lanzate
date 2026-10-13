import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { MpChargebackAlert } from '@/features/sales/components/order-detail/mp-chargeback-alert';
import type { MpChargebackFetcherProps } from '@/features/sales/types/order-detail.types';

export async function MpChargebackFetcher({ orderId, storeId }: MpChargebackFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);
  if (result.hasError || !result.payload) return null;

  const chargeback = result.payload.refunds.find((r) =>
    r.reason?.toLowerCase().includes('chargeback')
  );

  if (!chargeback) return null;

  return (
    <MpChargebackAlert
      amount={chargeback.amount}
      currency={chargeback.currency}
      chargebackDate={chargeback.createdAt.toString()}
    />
  );
}
