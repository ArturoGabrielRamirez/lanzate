'use client';

import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Money } from '@/features/global/components/money/money';
import { Text } from '@/features/global/components/typography/text/text';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatMoney } from '@/features/global/utils/format-money';
import { variantDisplaySku } from '@/features/products/utils/variant-display-sku';
import { ORDER_ITEM_ROW_GRID_CLASSNAME } from '@/features/sales/constants';
import type { OrderItemCardRowProps } from '@/features/sales/types/order-detail.types';
import { Link } from '@/i18n/navigation';

export function OrderItemCardRow({ item, currency, subdomain, campaignName }: OrderItemCardRowProps) {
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
    <IndustrialTableRow gridClassName={ORDER_ITEM_ROW_GRID_CLASSNAME}>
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
              <Text as="div" size="xs" weight="bold" tone="primary">
                <Money amount={lineTotal} currency={currency} tone="inherit" />
              </Text>
              {lineDiscount > 0 && (
                <Text size="2xs" tone="destructive" mono tabular>
                  -{formatMoney(lineDiscount, currency)}{campaignName ? ` · ${campaignName}` : ''}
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
            <Text size="xs" mono>
              {sku}
            </Text>
          ) : (
            <Text size="xs" >—</Text>
          )}
        </BaseCardContent>
      )}

      {/* Col 3: Qty — desktop only */}
      {!isMobile && (
        <BaseCardContent className="flex flex-col items-center justify-center gap-1">
          <Text size="sm" weight="normal" tabular>
            x{item.quantity}
          </Text>
          {returnedBadge}
        </BaseCardContent>
      )}

      {/* Col 4: Total — desktop only */}
      {!isMobile && (
        <BaseCardContent className="flex flex-col items-center justify-center gap-0.5">
          <Text as="div" size="xs" weight="bold" tone="primary">
            <Money amount={lineTotal} currency={currency} tone="inherit" />
          </Text>
          {lineDiscount > 0 && (
            <Text size="2xs" tone="destructive" mono tabular>
              -{formatMoney(lineDiscount, currency)}{campaignName ? ` · ${campaignName}` : ''}
            </Text>
          )}
        </BaseCardContent>
      )}
    </IndustrialTableRow>
  );
}
