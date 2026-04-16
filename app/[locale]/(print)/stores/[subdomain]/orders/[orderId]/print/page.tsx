import { notFound } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderReceipt } from '@/features/sales/components/print/order-receipt';
import { PrintPageShell } from '@/features/sales/components/print/print-page-shell';
import type { OrderPrintPageProps } from '@/features/sales/types/order-detail.types';
import { getOwnedStoreBySubdomainData } from '@/features/stores/data';

export default async function OrderPrintPage({ params }: OrderPrintPageProps) {
  const { subdomain, orderId } = await params;

  const { dbUser } = await requireAuth();

  const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
  if (!store) notFound();

  const result = await getOrderDetailAction(orderId, store.id);
  if (result.hasError || !result.payload) notFound();

  return (
    <PrintPageShell orderNumber={result.payload.saleNumber}>
      <OrderReceipt order={result.payload} store={store} />
    </PrintPageShell>
  );
}
