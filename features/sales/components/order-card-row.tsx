'use client';

import { Calendar, CreditCard, MapPin, PackageCheck, ShoppingBag, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Money } from '@/features/global/components/money/money';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';
import { formatMoney } from '@/features/global/utils/format-money';
import { ChannelBadge } from '@/features/sales/components/channel-badge';
import { OfflineSaleIcon } from '@/features/sales/components/offline-sale-icon';
import { OrderLifecycleBadge } from '@/features/sales/components/order-lifecycle-badge';
import { OrderRowActions } from '@/features/sales/components/order-row-actions';
import { PaymentStatusBadge } from '@/features/sales/components/payment-status-badge';
import { ORDER_ROW_GRID_CLASSNAME } from '@/features/sales/constants';
import type { OrderCardRowProps } from '@/features/sales/types/components';
import { Link } from '@/i18n/navigation';

/**
 * One order of the admin list, on the same industrial row as products and branches.
 *
 * Desktop grid: Order (+ customer, total) | Channel | Status | Payment | Date | Actions
 * Mobile: number, customer and total, the rest in the expandable section and the actions in the
 * RowActions sheet.
 */
export function OrderCardRow({ order, subdomain, isSelected = false }: OrderCardRowProps) {
  const t = useTranslations('orders.cardRow');
  const [expanded, setExpanded] = useState(false);
  const dateStr = formatDisplayDateTime(order.placedAt ?? order.createdAt);
  const detailHref = `/stores/${subdomain}/orders/${order.id}` as const;
  const expandableId = `order-${order.id}`;
  const paidTotal = order.paidTotal ?? 0;
  const remainingTotal = Math.max(0, order.total - paidTotal);
  const unitCount = 'unitCount' in order ? order.unitCount : order.itemCount;

  return (
    <IndustrialTableRow
      gridClassName={ORDER_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      {/* Col 1: Order icon + number + customer */}
      <BaseCardHeader
        icon={<Avatar shape="square" alt={t('orderIconAlt')} fallback={<ShoppingBag className="h-5 w-5 text-muted-foreground" />} />}
        title={
          <span className="inline-flex items-center gap-1.5">
            <Link
              href={detailHref}
              className="font-mono text-sm font-bold hover:underline underline-offset-2"
              onClick={(e) => e.stopPropagation()}
            >
              #{String(order.saleNumber).padStart(4, '0')}
            </Link>
            {order.hasOfflineWarnings && <OfflineSaleIcon />}
          </span>
        }
        description={
          <span className="text-xs text-muted-foreground line-clamp-1">
            {order.customerName ?? t('unknownCustomer')}
          </span>
        }
        action={
          <span className="shrink-0 whitespace-nowrap text-sm font-semibold">
            <Money amount={order.total} currency={order.currency} />
          </span>
        }
      />

      {/* Desktop: Col 2 — Channel (a category, not a status) */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <ChannelBadge channel={order.channel} />
      </BaseCardContent>

      {/* Desktop: Col 3 — Lifecycle status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <OrderLifecycleBadge status={order.lifecycleStatus} />
      </BaseCardContent>

      {/* Desktop: Col 4 — Payment status */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={order.paymentStatus} />
      </BaseCardContent>

      {/* Desktop: Col 5 — Date */}
      <BaseCardContent className="hidden flex-col justify-center md:flex">
        <span className="text-xs text-muted-foreground" suppressHydrationWarning>{dateStr}</span>
      </BaseCardContent>

      {/* Actions footer: view, print (RowActions) and, on a phone, the expand chevron */}
      <BaseCardFooter align="center" className="gap-1.5">
        <OrderRowActions order={order} subdomain={subdomain} isSelected={isSelected} />

        {/* Expand chevron — desktop reveals extra totals; mobile also restores hidden columns */}
        <ExpandToggleButton
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          isExpanded={expanded}
          onToggle={(e) => { e.stopPropagation(); setExpanded(v => !v); }}
          aria-label={expanded ? t('collapseAria') : t('expandAria')}
          aria-controls={expandableId}
          data-row-interactive="true"
        />
      </BaseCardFooter>

      {/* Extra order summary and the mobile-hidden row columns */}
      <BaseCardExpandable id={expandableId}>
        <div className="grid gap-4 border-t border-border/50 px-4 pb-3 pt-3 md:grid-cols-3">
          <div className="flex flex-col gap-2 md:hidden">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {t('summary')}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <OrderLifecycleBadge status={order.lifecycleStatus} />
              <PaymentStatusBadge status={order.paymentStatus} />
              <ChannelBadge channel={order.channel} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1" suppressHydrationWarning>
                <Calendar className="h-3.5 w-3.5" />
                {dateStr}
              </span>
              {order.branchName && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {t('branchLabel', { branch: order.branchName })}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <PackageCheck className="h-3.5 w-3.5" />
              {t('purchased')}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-border/60 px-3 py-2">
                <div className="text-sm font-semibold tabular-nums">{order.itemCount}</div>
                <div className="text-[10px] text-muted-foreground">{order.itemCount === 1 ? t('item') : t('items')}</div>
              </div>
              <div className="rounded-md border border-border/60 px-3 py-2">
                <div className="text-sm font-semibold tabular-nums">{unitCount}</div>
                <div className="text-[10px] text-muted-foreground">{t('units')}</div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <CreditCard className="h-3.5 w-3.5" />
              {t('paymentSummary')}
            </span>
            <div className="text-sm font-semibold tabular-nums">{formatMoney(paidTotal, order.currency)}</div>
            <div className="text-xs text-muted-foreground">
              {t('remaining')} {formatMoney(remainingTotal, order.currency)}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <UserRound className="h-3.5 w-3.5" />
              {t('customer')}
            </span>
            <div className="text-xs">{order.customerName ?? t('unknownCustomer')}</div>
            {order.customerPhone && <div className="text-xs text-muted-foreground">{order.customerPhone}</div>}
            {order.customerEmail && <div className="truncate text-xs text-muted-foreground">{order.customerEmail}</div>}
          </div>
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
