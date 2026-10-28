'use client';

import { ArrowUpRight, Printer, ShoppingBag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { ChannelBadge } from '@/features/sales/components/channel-badge';
import { OfflineSaleIcon } from '@/features/sales/components/offline-sale-icon';
import { PaymentStatusBadge } from '@/features/sales/components/payment-status-badge';
import type { OrderCardDefaultProps } from '@/features/sales/types/components';
import { formatOrderDate } from '@/features/sales/utils/format-order-date';
import { lifecycleBadgeVariant } from '@/features/sales/utils/order-status-display';
import { Link } from '@/i18n/navigation';

export function OrderCardDefault({ order, subdomain }: OrderCardDefaultProps) {
  const t = useTranslations('orders');
  const tRow = useTranslations('orders.cardRow');
  const locale = useLocale();
  const [expanded, setExpanded] = useState(false);
  const detailHref = `/stores/${subdomain}/orders/${order.id}` as const;
  const printHref = `/${locale}/stores/${subdomain}/orders/${order.id}/print`;

  return (
    <BaseCard
      layout="column"
      size="md"
      rounded="md"
      padding="none"
      grainy
      hover="muted"
      divided
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className="overflow-hidden h-full"
    >
      <BaseCardHeader
        icon={<Avatar shape="square" alt={tRow('orderIconAlt')} fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />} />}
        title={(
<span className="inline-flex items-center gap-1.5">
          <Link href={detailHref} className="font-mono text-sm font-semibold hover:underline">
            #{String(order.saleNumber).padStart(4, '0')}
          </Link>
            {order.hasOfflineWarnings && <OfflineSaleIcon />}
          </span>
        )}
        description={order.customerName ?? tRow('unknownCustomer')}
        action={(
          <span className="text-sm font-semibold">
            {formatCurrency(order.total, 'es-AR', order.currency)}
          </span>
        )}
      />
      <BaseCardContent className="flex flex-wrap items-center gap-2">
        <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
          {t(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof t>[0])}
        </Badge>
        <PaymentStatusBadge status={order.paymentStatus} />
        <ChannelBadge channel={order.channel} />
      </BaseCardContent>
      <BaseCardExpandable>
        <div className="flex items-center justify-between px-4 py-3 border-t border-border/50 text-xs text-muted-foreground">
          <span>{formatOrderDate(order.placedAt ?? order.createdAt)}</span>
          <span>{order.itemCount} {order.itemCount === 1 ? tRow('item') : tRow('items')}</span>
        </div>
      </BaseCardExpandable>
      <BaseCardFooter align="end">
        <Button variant="outline" size="icon-sm" aria-label={tRow('printReceipt')} tooltip={tRow('printReceipt')} asChild>
          <a href={printHref} target="_blank" rel="noopener noreferrer">
            <Printer className="h-4 w-4" />
          </a>
        </Button>
        <Button variant="outline" size="icon-sm" aria-label={tRow('viewDetails')} tooltip={tRow('viewDetails')} asChild>
          <Link href={detailHref}>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Button>
        <ExpandToggleButton
          variant="outline"
          isExpanded={expanded}
          onToggle={() => setExpanded((v) => !v)}
          aria-label={expanded ? tRow('collapseAria') : tRow('expandAria')}
        />
      </BaseCardFooter>
    </BaseCard>
  );
}
