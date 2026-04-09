'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Title } from '@/features/global/components/typography/title/title';
import { FulfillmentCard } from '@/features/sales/components/order-detail/fulfillment-card';
import type { OrderDetailFulfillmentProps } from '@/features/sales/types/order-detail.types';

export function OrderDetailFulfillment({ fulfillments, subdomain }: OrderDetailFulfillmentProps) {
  const t = useTranslations('orders');

  return (
    <div className="flex flex-col gap-2">
      <Title size="sm">{t('detail.fulfillmentSection')}</Title>

      {fulfillments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-12">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border shadow-sm">
            <Package className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">{t('detail.noFulfillment')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {fulfillments.map((fulfillment) => (
            <FulfillmentCard key={fulfillment.id} fulfillment={fulfillment} subdomain={subdomain} />
          ))}
        </div>
      )}
    </div>
  );
}
