'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import type { OrderItemCardRowProps } from '@/features/sales/types/order-detail.types';
import { Link } from '@/i18n/navigation';

export function OrderItemCardRow({ item, currency, subdomain, gridCols, campaignName }: OrderItemCardRowProps) {
  const isMobile = useIsMobile();
  const t = useTranslations('orders.detail.refundItems');
  // Units given back by refunds (audit A1)
  const returnedBadge = item.returnedQuantity > 0 ? (
    <Badge variant="warning" size="sm" className="w-fit">
      {t('returnedBadge', { quantity: item.returnedQuantity })}
    </Badge>
  ) : null;

  const imageUrl = item.product?.images?.[0]?.url ?? '';
  // An archived variant shows its original SKU, and a deleted product has no page to link to
  // (sales-bajo-archived-variant-stock.md)
  const sku = item.variantSkuSnapshot ?? (item.variant ? variantDisplaySku(item.variant) : null);
  const productHref = item.productId && !item.product?.deletedAt
    ? `/stores/${subdomain}/products/${item.productId}`
    : null;

  const lineTotal = typeof item.lineTotal === 'object'
    ? (item.lineTotal as { toNumber: () => number }).toNumber()
    : Number(item.lineTotal);
  const lineDiscount = typeof item.lineDiscount === 'object'
    ? (item.lineDiscount as { toNumber: () => number }).toNumber()
    : Number(item.lineDiscount);

  const productIcon = (
    <Avatar
      shape="square"
      src={imageUrl}
      alt={item.productNameSnapshot}
      fallback={<Package className="h-5 w-5 text-muted-foreground" />}
    />
  );

  return (
    <BaseCard
      grainy
      rounded="md"
      hover="primary"
      padding="none"
      size="sm"
      layout={isMobile ? 'column' : 'row'}
      divided={!isMobile}
      className={!isMobile ? `grid! ${gridCols} items-center` : undefined}
    >
      {/* Col 1: Product — image + name; SKU + total shown on mobile */}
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
        description={
          isMobile && (sku || returnedBadge) ? (
            <span className="flex flex-wrap items-center gap-1.5">
              {sku && <span>SKU: {sku}</span>}
              {returnedBadge}
            </span>
          ) : undefined
        }
        action={
          isMobile ? (
            <div className="flex flex-col items-end shrink-0 gap-0.5">
              <Text size="xs" className="font-bold font-mono tabular-nums text-primary">
                {formatCurrency(lineTotal, 'es-AR', currency)}
              </Text>
              {lineDiscount > 0 && (
                <Text size="2xs" className="text-destructive font-mono tabular-nums">
                  -{formatCurrency(lineDiscount, 'es-AR', currency)}{campaignName ? ` · ${campaignName}` : ''}
                </Text>
              )}
            </div>
          ) : undefined
        }
      />

      {/* Col 2: SKU — desktop only */}
      {!isMobile && (
        <BaseCardContent className="flex items-center justify-center">
          {sku ? (
            <Text size="xs" className="font-mono text-muted-foreground">
              {sku}
            </Text>
          ) : (
            <Text size="xs" className="text-muted-foreground">—</Text>
          )}
        </BaseCardContent>
      )}

      {/* Col 3: Qty — desktop only */}
      {!isMobile && (
        <BaseCardContent className="flex flex-col items-center justify-center gap-1">
          <Text size="sm" weight="normal" className="tabular-nums">
            x{item.quantity}
          </Text>
          {returnedBadge}
        </BaseCardContent>
      )}

      {/* Col 4: Total — desktop only */}
      {!isMobile && (
        <BaseCardContent className="flex flex-col items-center justify-center gap-0.5">
          <Text size="xs" className="font-bold font-mono tabular-nums text-primary">
            {formatCurrency(lineTotal, 'es-AR', currency)}
          </Text>
          {lineDiscount > 0 && (
            <Text size="2xs" className="text-destructive font-mono tabular-nums">
              -{formatCurrency(lineDiscount, 'es-AR', currency)}{campaignName ? ` · ${campaignName}` : ''}
            </Text>
          )}
        </BaseCardContent>
      )}
    </BaseCard>
  );
}
