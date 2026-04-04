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
import type { OrderListItem } from '@/features/sales/types/order-listing.types';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { cn } from '@/features/shadcn/utils/cn';

interface OrderCardRowProps {
  order: OrderListItem;
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

function LifecycleStatusBadge({ status }: { status: string }) {
  const t = useTranslations('orders.lifecycleStatus');

  const variants: Record<string, string> = {
    OPEN: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    COMPLETED: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    CANCELLED: 'bg-destructive/10 text-destructive border-destructive/20',
    QUOTE: 'bg-muted text-muted-foreground border-border',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
        variants[status] ?? variants.QUOTE
      )}
    >
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </span>
  );
}

function PaymentStatusBadge({ status }: { status: string }) {
  const t = useTranslations('orders.paymentStatus');

  const variants: Record<string, 'default' | 'destructive' | 'secondary' | 'outline'> = {
    PAID: 'default',
    UNPAID: 'destructive',
    PARTIALLY_PAID: 'secondary',
    PARTIALLY_REFUNDED: 'secondary',
    REFUNDED: 'outline',
  };

  return (
    <Badge variant={variants[status] ?? 'outline'} size="sm">
      {t(status as Parameters<typeof t>[0], { defaultValue: status })}
    </Badge>
  );
}

function ChannelBadge({ channel }: { channel: string }) {
  const t = useTranslations('orders.channel');
  return (
    <Badge variant="outline" size="sm">
      {t(channel as Parameters<typeof t>[0], { defaultValue: channel })}
    </Badge>
  );
}

export function OrderCardRow({ order }: OrderCardRowProps) {
  const t = useTranslations('orders.cardRow');
  const dateStr = formatDate(order.placedAt ?? order.createdAt);

  return (
    <BaseCard
      layout="row"
      divided
      size="sm"
      variant="default"
      hover="primary"
      columnGap="none"
      className={cn(
        'rounded-lg',
        '[&>[data-slot=base-card-content]]:border-l-0',
        '[&>[data-slot=base-card-footer]]:border-l-0',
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
              <span className="block font-mono text-sm font-bold leading-tight text-foreground">
                #{String(order.saleNumber).padStart(4, '0')}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {order.customerName ?? t('unknownCustomer')}
              </span>
            </div>
            <span className="shrink-0 text-sm font-semibold">
              {formatCurrency(order.total, order.currency)}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <LifecycleStatusBadge status={order.lifecycleStatus} />
            <PaymentStatusBadge status={order.paymentStatus} />
            <ChannelBadge channel={order.channel} />
          </div>
        </div>
      </BaseCardContent>

      {/* Desktop: Column 1 — Sale number + icon */}
      <BaseCardHeader
        className="hidden w-28 shrink-0 md:flex"
        icon={
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </div>
        }
        title={
          <span className="font-mono text-sm font-bold">
            #{String(order.saleNumber).padStart(4, '0')}
          </span>
        }
        description={
          <span className="text-xs text-muted-foreground">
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
        <LifecycleStatusBadge status={order.lifecycleStatus} />
      </BaseCardContent>

      {/* Desktop: Column 5 — Payment status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={order.paymentStatus} />
      </BaseCardContent>

      {/* Desktop: Column 6 — Total */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-sm font-semibold">
          {formatCurrency(order.total, order.currency)}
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
