'use client';

import { Package } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { OrderItemCardRowProps } from '@/features/sales/types/order-detail.types';
import { Link } from '@/i18n/navigation';

export function OrderItemCardRow({ item, currency, subdomain }: OrderItemCardRowProps) {
  const [imgError, setImgError] = useState(false);

  const imageUrl = item.product?.images?.[0]?.url ?? '';
  const sku = item.variantSkuSnapshot ?? item.variant?.sku ?? null;
  const productHref = item.productId
    ? `/stores/${subdomain}/products/${item.productId}`
    : null;

  const lineTotal = typeof item.lineTotal === 'object'
    ? (item.lineTotal as { toNumber: () => number }).toNumber()
    : Number(item.lineTotal);
  const lineDiscount = typeof item.lineDiscount === 'object'
    ? (item.lineDiscount as { toNumber: () => number }).toNumber()
    : Number(item.lineDiscount);

  const productIcon = imageUrl && !imgError ? (
    <div className="relative w-full h-full overflow-hidden rounded-lg">
      <Image
        src={imageUrl}
        alt={item.productNameSnapshot}
        fill
        sizes="36px"
        className="object-cover"
        onError={() => setImgError(true)}
      />
    </div>
  ) : (
    <Package className="size-4" />
  );

  return (
    <BaseCard
      variant="ghost"
      padding="none"
      rounded="md"
      grainy
      className="border-none!"
    >
      <BaseCardHeader
        icon={productIcon}
        title={
          productHref ? (
            <Link href={productHref} className="hover:underline leading-none">
              {item.productNameSnapshot}
            </Link>
          ) : (
            <span className="leading-none">{item.productNameSnapshot}</span>
          )
        }
        description={sku ? `SKU: ${sku}` : undefined}
        action={
          <div className="flex flex-col gap-1.5 shrink-0 items-end">
            <div className="flex flex-col items-end">
              <Text size="xs" className="font-bold font-mono tabular-nums text-primary">
                {formatCurrency(lineTotal, 'es-AR', currency)}
              </Text>
              {lineDiscount > 0 && (
                <Text size="2xs" className="text-destructive font-mono tabular-nums">
                  -{formatCurrency(lineDiscount, 'es-AR', currency)}
                </Text>
              )}
            </div>
          </div>
        }
      />
    </BaseCard>
  );
}
