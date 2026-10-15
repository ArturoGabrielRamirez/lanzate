import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getOrderDetailData } from '@/features/sales/data/get-order-detail.data';
import { OrderRefundReceipt } from '@/features/sales/components/print/order-refund-receipt';
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell';
import type { OrderPrintPageProps } from '@/features/sales/types/order-detail.types';
import { serializeOrderDetail } from '@/features/sales/utils/serialize-order-detail';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export default async function OrderRefundReceiptPage({ params }: OrderPrintPageProps) {
  const { subdomain, orderId } = await params;

  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
  if (!store) notFound();

  const rawOrder = await getOrderDetailData(orderId, store.id);
  if (!rawOrder) notFound();

  const order = serializeOrderDetail(rawOrder);

  const hasRefund = order.payments.some((p) =>
    p.refunds.some((r) => r.status === 'SUCCEEDED'),
  );
  if (!hasRefund) notFound();

  return (
    <PrintPageShell orderNumber={order.saleNumber}>
      <OrderRefundReceipt order={order} store={store} />
    </PrintPageShell>
  );
}
