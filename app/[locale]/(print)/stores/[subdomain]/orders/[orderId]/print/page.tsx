import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getOrderDetailData } from '@/features/sales/data/get-order-detail.data';
import { OrderReceipt } from '@/features/sales/components/print/order-receipt';
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell';
import type { OrderPrintPageProps } from '@/features/sales/types/order-detail.types';
import { serializeOrderDetail } from '@/features/sales/utils/serialize-order-detail';
import { getStoreAccessContextData } from '@/features/stores/data';

export default async function OrderPrintPage({ params }: OrderPrintPageProps) {
  const { subdomain, orderId } = await params;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();

  const rawOrder = await getOrderDetailData(orderId, accessContext.store.id);
  if (!rawOrder) notFound();

  const order = serializeOrderDetail(rawOrder);

  return (
    <PrintPageShell orderNumber={order.saleNumber}>
      <OrderReceipt order={order} store={accessContext.store} />
    </PrintPageShell>
  );
}
