import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getOrderDetailData } from '@/features/sales/data/get-order-detail.data';
import { OrderReceipt } from '@/features/sales/components/print/order-receipt';
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell';
import type { OrderPrintPageProps } from '@/features/sales/types/order-detail.types';
import { serializeOrderDetail } from '@/features/sales/utils/serialize-order-detail';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export default async function OrderPrintPage({ params }: OrderPrintPageProps) {
  const { subdomain, orderId } = await params;

  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
  if (!store) notFound();

  const rawOrder = await getOrderDetailData(orderId, store.id);
  if (!rawOrder) notFound();

  const order = serializeOrderDetail(rawOrder);

  return (
    <PrintPageShell orderNumber={order.saleNumber}>
      <OrderReceipt order={order} store={store} />
    </PrintPageShell>
  );
}
