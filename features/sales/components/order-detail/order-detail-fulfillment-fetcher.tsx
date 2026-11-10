import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailFulfillment } from '@/features/sales/components/order-detail/order-detail-fulfillment';
import { getHandoverUndoBlockerData } from '@/features/sales/data/get-handover-undo-blocker.data';
import type { OrderDetailFulfillmentFetcherProps } from '@/features/sales/types/order-detail.types';
import { prisma } from '@/lib/prisma';

export async function OrderDetailFulfillmentFetcher({ orderId, storeId, subdomain, canUndoHandoverPermission }: OrderDetailFulfillmentFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  // "Deshacer entrega" is per fulfillment (M29 resto): each one's own 48h
  // window. Only a COMPLETED non-digital one can qualify, so the rest skip the query.
  const undoCandidates = canUndoHandoverPermission
    ? result.payload.fulfillments.filter((f) => f.status === 'COMPLETED' && f.type !== 'DIGITAL')
    : [];
  const undoableFulfillmentIds = (
    await Promise.all(
      undoCandidates.map(async (f) =>
        (await getHandoverUndoBlockerData(prisma, orderId, f.id)) === null ? f.id : null,
      ),
    )
  ).filter((id): id is string => id !== null);

  return (
    <OrderDetailFulfillment
      fulfillments={result.payload.fulfillments}
      subdomain={subdomain}
      customerEmail={result.payload.customerEmail}
      undoableFulfillmentIds={undoableFulfillmentIds}
    />
  );
}
