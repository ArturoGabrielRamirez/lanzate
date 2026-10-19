'use client';

import { ArrowUpRight, ChevronDown, MoreHorizontal, Printer, ShoppingBag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ShortcutBadge } from '@/features/global/components/keyboard-shortcuts/shortcut-hint';
import { Typography } from '@/features/global/components/typography/typography/typography';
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
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { cn } from '@/features/shadcn/utils/cn';
import { Link, useRouter } from '@/i18n/navigation';

export function OrderCardRow({ order, subdomain, isSelected = false }: OrderCardRowProps) {
  const t = useTranslations('orders.cardRow');
  const tOrders = useTranslations('orders');
  const locale = useLocale();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const dateStr = formatOrderDate(order.placedAt ?? order.createdAt);
  const handleView = () => router.push(`/stores/${subdomain}/orders/${order.id}`);
  const detailHref = `/stores/${subdomain}/orders/${order.id}` as const;
  const printHref = `/${locale}/stores/${subdomain}/orders/${order.id}/print`;

  return (
    <>
    {false && (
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
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className={cn(
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[2fr_1fr_1fr_1fr_1fr_80px]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
    >
      {/* Col 1: Order icon + number + customer */}
      <BaseCardHeader
        icon={<Avatar shape="square" alt="Order" fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />} />}
        title={
          <Link
            href={detailHref}
            className="font-mono text-sm font-bold hover:underline underline-offset-2"
            onClick={(e) => e.stopPropagation()}
          >
            #{String(order.saleNumber).padStart(4, '0')}
          </Link>
        }
        description={
          <span className="text-xs text-muted-foreground line-clamp-1">
            {order.customerName ?? t('unknownCustomer')}
          </span>
        }
        action={
          <span className="shrink-0 text-sm font-semibold whitespace-nowrap">
            {formatCurrency(order.total, 'es-AR', order.currency)}
          </span>
        }
      />

      {/* Desktop: Col 2 — Channel */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <ChannelBadge channel={order.channel} />
      </BaseCardContent>

      {/* Desktop: Col 3 — Lifecycle status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
          {tOrders(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])}
        </Badge>
      </BaseCardContent>

      {/* Desktop: Col 4 — Payment status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={order.paymentStatus} />
      </BaseCardContent>

      {/* Desktop: Col 5 — Date */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-xs text-muted-foreground" suppressHydrationWarning>{dateStr}</span>
      </BaseCardContent>

      {/* Actions footer */}
      <BaseCardFooter align="center" className="gap-1.5">
        {/* Mobile: DropDrawer */}
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t('moreActionsAria')}
              className="md:hidden"
              data-row-interactive="true"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerLabel className="flex flex-col">
              <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">#{String(order.saleNumber).padStart(4, '0')}</Typography>
              <Typography as="span" variant="muted" className="font-mono text-xs">{order.customerName ?? t('unknownCustomer')}</Typography>
            </DropDrawerLabel>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              <DropDrawerItem onClick={handleView}>
                <ArrowUpRight className="h-4 w-4 mr-2" />
                {t('viewDetails')}
              </DropDrawerItem>
              <DropDrawerItem onSelect={() => window.open(printHref, '_blank')}>
                <Printer className="h-4 w-4 mr-2" />
                {t('printReceipt')}
              </DropDrawerItem>
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>

        {/* Desktop: Print button */}
        <div className="relative hidden md:inline-flex">
          <Button
            data-row-interactive="true"
            size="icon-sm"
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
          {isSelected && <ShortcutBadge letter="I" />}
        </div>

        {/* View detail — always visible */}
        <div className="relative">
          <Button
            data-row-interactive="true"
            size="icon-sm"
            variant="outline"
            aria-label={t('viewDetails')}
            tooltip={t('viewDetails')}
            onClick={(event) => event.stopPropagation()}
            asChild
          >
            <Link href={detailHref}>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
          {isSelected && <ShortcutBadge letter="↵" />}
        </div>

        {/* Mobile: expand chevron */}
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={expanded ? t('collapseAria') : t('expandAria')}
          className="md:hidden"
          data-row-interactive="true"
          onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
        </Button>
      </BaseCardFooter>

      {/* Mobile expandable — badges + date + meta */}
      <BaseCardExpandable>
        <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
              {tOrders(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])}
            </Badge>
            <PaymentStatusBadge status={order.paymentStatus} />
            <ChannelBadge channel={order.channel} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span suppressHydrationWarning>{dateStr}</span>
            <span>{order.itemCount} {order.itemCount === 1 ? t('item') : t('items')}</span>
            {order.branchName && <span>{order.branchName}</span>}
          </div>
        </div>
      </BaseCardExpandable>
    </BaseCard>
    )}

    <BaseCard
      layout="row"
      divided
      size="sm"
      padding="none"
      variant="outline"
      hover="muted"
      columnGap="none"
      rounded="none"
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className={cn(
        'border-0 shadow-none',
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[2fr_1fr_1fr_1fr_1fr_80px]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
    >
      {/* Col 1: Order icon + number + customer */}
      <BaseCardHeader
        icon={<Avatar shape="square" alt="Order" fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />} />}
        title={
          <Link
            href={detailHref}
            className="font-mono text-sm font-bold hover:underline underline-offset-2"
            onClick={(e) => e.stopPropagation()}
          >
            #{String(order.saleNumber).padStart(4, '0')}
          </Link>
        }
        description={
          <span className="text-xs text-muted-foreground line-clamp-1">
            {order.customerName ?? t('unknownCustomer')}
          </span>
        }
        action={
          <span className="shrink-0 text-sm font-semibold whitespace-nowrap">
            {formatCurrency(order.total, 'es-AR', order.currency)}
          </span>
        }
      />

      {/* Desktop: Col 2 — Channel */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <ChannelBadge channel={order.channel} />
      </BaseCardContent>

      {/* Desktop: Col 3 — Lifecycle status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
          {tOrders(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])}
        </Badge>
      </BaseCardContent>

      {/* Desktop: Col 4 — Payment status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={order.paymentStatus} />
      </BaseCardContent>

      {/* Desktop: Col 5 — Date */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-xs text-muted-foreground" suppressHydrationWarning>{dateStr}</span>
      </BaseCardContent>

      {/* Actions footer */}
      <BaseCardFooter align="center" className="gap-1.5">
        {/* Mobile: DropDrawer */}
        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t('moreActionsAria')}
              className="md:hidden"
              data-row-interactive="true"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerLabel className="flex flex-col">
              <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">#{String(order.saleNumber).padStart(4, '0')}</Typography>
              <Typography as="span" variant="muted" className="font-mono text-xs">{order.customerName ?? t('unknownCustomer')}</Typography>
            </DropDrawerLabel>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              <DropDrawerItem onClick={handleView}>
                <ArrowUpRight className="h-4 w-4 mr-2" />
                {t('viewDetails')}
              </DropDrawerItem>
              <DropDrawerItem onSelect={() => window.open(printHref, '_blank')}>
                <Printer className="h-4 w-4 mr-2" />
                {t('printReceipt')}
              </DropDrawerItem>
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>

        {/* Desktop: Print button */}
        <div className="relative hidden md:inline-flex">
          <Button
            data-row-interactive="true"
            size="icon-sm"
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
          {isSelected && <ShortcutBadge letter="I" />}
        </div>

        {/* View detail — always visible */}
        <div className="relative">
          <Button
            data-row-interactive="true"
            size="icon-sm"
            variant="outline"
            aria-label={t('viewDetails')}
            tooltip={t('viewDetails')}
            onClick={(event) => event.stopPropagation()}
            asChild
          >
            <Link href={detailHref}>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
          {isSelected && <ShortcutBadge letter="↵" />}
        </div>

        {/* Mobile: expand chevron */}
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={expanded ? t('collapseAria') : t('expandAria')}
          className="md:hidden"
          data-row-interactive="true"
          onClick={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", expanded && "rotate-180")} />
        </Button>
      </BaseCardFooter>

      {/* Mobile expandable — badges + date + meta */}
      <BaseCardExpandable>
        <div className="flex flex-col gap-2 px-4 pb-3 pt-2 border-t border-border/50">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={lifecycleBadgeVariant(order.lifecycleStatus)} size="sm">
              {tOrders(`lifecycleStatus.${order.lifecycleStatus}` as Parameters<typeof tOrders>[0])}
            </Badge>
            <PaymentStatusBadge status={order.paymentStatus} />
            <ChannelBadge channel={order.channel} />
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span suppressHydrationWarning>{dateStr}</span>
            <span>{order.itemCount} {order.itemCount === 1 ? t('item') : t('items')}</span>
            {order.branchName && <span>{order.branchName}</span>}
          </div>
        </div>
      </BaseCardExpandable>
    </BaseCard>
    </>
  );
}
