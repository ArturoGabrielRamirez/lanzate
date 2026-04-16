'use client';

import { ArrowUpRight, Printer, ShoppingBag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { ChannelBadge } from '@/features/sales/components/channel-badge';
import { PaymentStatusBadge } from '@/features/sales/components/payment-status-badge';
import type { OrderCardRowProps } from '@/features/sales/types/components';
import { formatOrderDate } from '@/features/sales/utils/format-order-date';
import { lifecycleBadgeVariant } from '@/features/sales/utils/order-status-display';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

export function OrderCardRow({ order, subdomain }: OrderCardRowProps) {
  const t = useTranslations('orders.cardRow');
  const tOrders = useTranslations('orders');
  const locale = useLocale();
  const dateStr = formatOrderDate(order.placedAt ?? order.createdAt);
  const detailHref = `/stores/${subdomain}/orders/${order.id}` as const;
  const printHref = `/${locale}/stores/${subdomain}/orders/${order.id}/print`;

  return (
    <BaseCard
      layout="row"
      divided
      size="sm"
      padding="none"
      variant="default"
      hover="primary"
      columnGap="none"
      grainy
      rounded="md"
      className={cn(
        '*:data-[slot=base-card-content]:border-l-0',
        '*:data-[slot=base-card-footer]:border-l-0',
        'md:grid! md:grid-cols-[1.5fr_1fr_1.5fr_1fr_1fr_1fr_1fr_80px]',
        'md:*:data-[slot=base-card-content]:border-l',
        'md:*:data-[slot=base-card-footer]:border-l',
      )}
    >
      {/* Mobile layout */}
      <BaseCardContent className="flex w-full flex-none basis-full items-center gap-3 md:hidden">
        <Avatar shape="square" alt="Order" fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={detailHref}
                className="block font-mono text-sm font-bold leading-tight hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                #{String(order.saleNumber).padStart(4, '0')}
              </Link>
              <span className="block truncate text-xs text-muted-foreground">
                {order.customerName ?? t('unknownCustomer')}
              </span>
            </div>
            <span className="shrink-0 text-sm font-semibold">
              {formatCurrency(order.total, 'es-AR', order.currency)}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">{tOrders(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])}</Badge>
            <PaymentStatusBadge status={order.paymentStatus} />
            <ChannelBadge channel={order.channel} />
          </div>
        </div>
      </BaseCardContent>

      {/* Desktop: Column 1 — Sale number + icon */}
      <BaseCardHeader
        className="hidden md:flex"
        icon={<Avatar shape="square" alt="Order" fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />} />}
        title={
          <Link
            href={detailHref}
            className="font-mono text-sm font-bold hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            #{String(order.saleNumber).padStart(4, '0')}
          </Link>
        }
        description={
          <span className="text-xs text-muted-foreground flex">
            {order.itemCount} {order.itemCount === 1 ? t('item') : t('items')}
          </span>
        }
      />

      {/* Desktop: Column 2 — Channel */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <ChannelBadge channel={order.channel} />
      </BaseCardContent>

      {/* Desktop: Column 3 — Customer */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="truncate text-sm text-foreground">
          {order.customerName ?? <span className="text-muted-foreground">—</span>}
        </span>
        {order.branchName && (
          <span className="truncate text-xs text-muted-foreground">{order.branchName}</span>
        )}
      </BaseCardContent>

      {/* Desktop: Column 4 — Lifecycle status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">{tOrders(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])}</Badge>
      </BaseCardContent>

      {/* Desktop: Column 5 — Payment status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={order.paymentStatus} />
      </BaseCardContent>

      {/* Desktop: Column 6 — Total */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-sm font-semibold">
          {formatCurrency(order.total, 'es-AR', order.currency)}
        </span>
      </BaseCardContent>

      {/* Desktop: Column 7 — Date */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-xs text-muted-foreground">{dateStr}</span>
      </BaseCardContent>

      {/* Desktop: Actions footer */}
      <BaseCardFooter align="center" className="hidden w-auto flex-none gap-2 md:flex">
        <Button
          data-row-interactive="true"
          size="icon-xs"
          variant="outline"
          aria-label={t('printReceipt')}
          tooltip={t('printReceipt')}
          onClick={(event) => event.stopPropagation()}
          asChild
        >
          <a href={printHref} target="_blank" rel="noopener noreferrer">
            <Printer />
          </a>
        </Button>
        <Button
          data-row-interactive="true"
          size="icon-xs"
          variant="outline"
          aria-label={t('viewDetails')}
          tooltip={t('viewDetails')}
          onClick={(event) => event.stopPropagation()}
          asChild
        >
          <Link href={detailHref}>
            <ArrowUpRight />
          </Link>
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
