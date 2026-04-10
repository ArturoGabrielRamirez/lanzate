'use client';

import { MoreHorizontal, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';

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
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

export function OrderCardRow({ order, subdomain }: OrderCardRowProps) {
  const t = useTranslations('orders.cardRow');
  const tOrders = useTranslations('orders');
  const dateStr = formatOrderDate(order.placedAt ?? order.createdAt);
  const detailHref = `/stores/${subdomain}/orders/${order.id}` as const;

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
        '[&>[data-slot=base-card-content]]:border-l-0',
        '[&>[data-slot=base-card-footer]]:border-l-0',
        'md:grid! md:grid-cols-[1.5fr_1fr_1.5fr_1fr_1fr_1fr_1fr_80px]',
        'md:[&>[data-slot=base-card-content]]:border-l',
        'md:[&>[data-slot=base-card-footer]]:border-l',
      )}
    >
      {/* Mobile layout */}
      <BaseCardContent className="flex w-full flex-none basis-full items-center gap-3 md:hidden">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          <ShoppingBag className="h-4 w-4 text-muted-foreground" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={detailHref}
                className="block font-mono text-sm font-bold leading-tight text-primary hover:underline"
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
        icon={
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </div>
        }
        title={
          <Link
            href={detailHref}
            className="font-mono text-sm font-bold text-primary hover:underline"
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
      <BaseCardFooter align="end" className="hidden w-auto flex-none gap-2 md:flex">
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              data-row-interactive="true"
              size="icon"
              variant="outline"
              aria-label={t('moreActionsAria')}
              onClick={(event) => event.stopPropagation()}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerGroup>
              <DropDrawerItem>{t('viewDetails')}</DropDrawerItem>
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>
      </BaseCardFooter>
    </BaseCard>
  );
}
