import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderRefundReceipt } from '@/features/sales/components/print/order-refund-receipt';
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell';
import type { OrderPrintPageProps } from '@/features/sales/types/order-detail.types';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export default async function OrderRefundReceiptPage({ params }: OrderPrintPageProps) {
  const { subdomain, orderId } = await params;

  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
  if (!store) notFound();

  const result = await getOrderDetailAction(orderId, store.id);
  if (result.hasError || !result.payload) notFound();

  const hasRefund = result.payload.payments.some((p) =>
    p.refunds.some((r) => r.status === 'SUCCEEDED'),
  );
  if (!hasRefund) notFound();

  return (
    <PrintPageShell orderNumber={result.payload.saleNumber}>
      <OrderRefundReceipt order={result.payload} store={store} />
    </PrintPageShell>
  );
}
