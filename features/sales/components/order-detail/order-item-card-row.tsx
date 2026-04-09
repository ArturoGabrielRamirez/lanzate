'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatCurrency } from '@/features/global/utils/format-currency';
import type { OrderItemCardRowProps } from '@/features/sales/types/order-detail.types';
import { Link } from '@/i18n/navigation';

export function OrderItemCardRow({ item, currency, subdomain }: OrderItemCardRowProps) {
  const t = useTranslations('orders');
  const isMobile = useIsMobile();

  const imageUrl = item.product?.images?.[0]?.url ?? '';
  const sku = item.variantSkuSnapshot ?? item.variant?.sku ?? '—';
  const productHref = item.productId
    ? `/stores/${subdomain}/products/${item.productId}`
    : null;

  const unitPrice = typeof item.unitPrice === 'object'
    ? (item.unitPrice as { toNumber: () => number }).toNumber()
    : Number(item.unitPrice);
  const lineTotal = typeof item.lineTotal === 'object'
    ? (item.lineTotal as { toNumber: () => number }).toNumber()
    : Number(item.lineTotal);
  const lineDiscount = typeof item.lineDiscount === 'object'
    ? (item.lineDiscount as { toNumber: () => number }).toNumber()
    : Number(item.lineDiscount);

  return (
    <BaseCard
      grainy
      rounded="md"
      hover="primary"
      layout={isMobile ? 'column' : 'row'}
      size={isMobile ? 'md' : 'sm'}
      divided={!isMobile}
      padding="none"
      columnGap={isMobile ? 'sm' : 'none'}
      className={!isMobile ? 'grid! grid-cols-[2fr_1fr_1fr_1fr]' : undefined}
    >
      {/* Column 1: Product name + SKU */}
      <BaseCardHeader
        className="max-md:pb-0"
        title={
          productHref ? (
            <Link href={productHref} className="font-medium hover:underline">
              {item.productNameSnapshot}
            </Link>
          ) : (
            <span className="font-medium">{item.productNameSnapshot}</span>
          )
        }
        description={sku !== '—' ? `SKU: ${sku}` : undefined}
        action={
          isMobile && (
            <Typography variant="large" className="font-bold">
              {formatCurrency(lineTotal, 'es-AR', currency)}
            </Typography>
          )
        }
        icon={
          <Avatar
            shape="square"
            src={imageUrl}
            alt={item.productNameSnapshot}
            fallback={<Package className="h-5 w-5 text-muted-foreground" />}
          >
            <Package />
          </Avatar>
        }
      />

      {/* Column 2: Quantity (desktop only) */}
      {!isMobile && (
        <BaseCardContent className="grow justify-center">
          <Text size="sm" className="font-semibold tabular-nums">
            {t('detail.qty', { count: item.quantity })}
          </Text>
        </BaseCardContent>
      )}

      {/* Column 3: Unit price (desktop only) */}
      {!isMobile && (
        <BaseCardContent className="grow justify-center">
          <div className="flex flex-col items-center gap-0.5">
            <Text size="sm" className="font-mono tabular-nums">
              {formatCurrency(unitPrice, 'es-AR', currency)}
            </Text>
            {lineDiscount > 0 && (
              <Text size="2xs" className="text-destructive font-mono">
                -{formatCurrency(lineDiscount, 'es-AR', currency)}
              </Text>
            )}
          </div>
        </BaseCardContent>
      )}

      {/* Column 4: Line total (desktop only) */}
      {!isMobile && (
        <BaseCardFooter align="center" className="w-auto flex-none">
          <Text size="sm" className="font-bold font-mono tabular-nums text-primary">
            {formatCurrency(lineTotal, 'es-AR', currency)}
          </Text>
        </BaseCardFooter>
      )}
    </BaseCard>
  );
}
