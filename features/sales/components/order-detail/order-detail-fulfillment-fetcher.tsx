
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailFulfillment } from '@/features/sales/components/order-detail/order-detail-fulfillment';
import { getHandoverUndoBlockerData } from '@/features/sales/data/get-handover-undo-blocker.data';
import type { OrderDetailFulfillmentFetcherProps } from '@/features/sales/types/order-detail.types';
import { prisma } from '@/lib/prisma';

export async function OrderDetailFulfillmentFetcher({ orderId, storeId, subdomain, canUndoHandoverPermission }: OrderDetailFulfillmentFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const mainFulfillment = result.payload.fulfillments[0];
  const canUndoHandover =
    canUndoHandoverPermission &&
    !!mainFulfillment &&
    (await getHandoverUndoBlockerData(prisma, orderId, mainFulfillment.id)) === null;

  return (
    <OrderDetailFulfillment
      fulfillments={result.payload.fulfillments}
      subdomain={subdomain}
      customerEmail={result.payload.customerEmail}
      canUndoHandover={canUndoHandover}
    />
  );
}
