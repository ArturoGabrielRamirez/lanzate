'use client';

/**
 * PaymentCardRow Component
 *
 * Single payment row in the billing history list. Uses the same BaseCard
 * grid-row pattern as ProductCardRow / BranchCardRow: explicit grid-cols
 * override, divided, grainy, hover="primary".
 *
 * Desktop grid: Date/Payment ID (amount inline) | Status | Actions
 * Mobile: header only (date + amount), status revealed via expandable section.
 */

import { ChevronDown, Download, Receipt } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { PaymentStatusBadge } from '@/features/billing/components/payment-status-badge';
import { INVOICE_API_PATH } from '@/features/billing/constants/invoice.constants';
import type { Payment } from '@/features/billing/types/billing';
import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCard,
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { cn } from '@/features/shadcn/utils/cn';

function formatDate(date: Date | string | null, locale: string): string {
  if (!date) return '-';
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function PaymentCardRow({ payment }: { payment: Payment }) {
  const t = useTranslations('billing.table');
  const locale = useLocale();
  const intlLocale = locale === 'es' ? 'es-AR' : 'en-US';
  const [expanded, setExpanded] = useState(false);

  const handleDownloadInvoice = () => {
    window.open(`${INVOICE_API_PATH}${payment.id}`, '_blank');
  };

  return (
    <BaseCard
      variant="default"
      rounded="md"
      hover="primary"
      layout="row"
      size="sm"
      divided
      grainy
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      padding="none"
      columnGap="none"
      className={cn(
        '*:data-[slot=base-card-content]:border-l-0',
        'md:grid! md:grid-cols-[1.5fr_1fr_120px]',
        'md:*:data-[slot=base-card-content]:border-l',
      )}
    >
      {/* Col 1: icon + date + payment id, amount in the action slot */}
      <BaseCardHeader
        icon={
          <Avatar shape="square">
            <div className="flex h-full w-full items-center justify-center bg-primary/20">
              <Receipt className="h-4 w-4 text-primary" />
            </div>
          </Avatar>
        }
        title={
          <span className="text-sm font-medium">
            {formatDate(payment.paidAt || payment.createdAt, intlLocale)}
          </span>
        }
        description={
          <span className="font-mono text-xs text-muted-foreground">
            {payment.mercadopagoPaymentId ? `#${String(payment.mercadopagoPaymentId).slice(-8)}` : '—'}
          </span>
        }
        action={
          <span className="shrink-0 text-sm font-semibold whitespace-nowrap">
            {formatCurrency(Number(payment.amount), intlLocale, payment.currency)}
          </span>
        }
      />

      {/* Col 2: Status — desktop only, revealed via expand on mobile */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={payment.status} />
      </BaseCardContent>

      {/* Col 3: Actions */}
      <BaseCardFooter align="center" className="gap-1.5">
        <Button
          size="icon-sm"
          variant="outline"
          tooltip={t('downloadInvoice')}
          aria-label={t('downloadInvoice')}
          data-row-interactive="true"
          onClick={(e) => { e.stopPropagation(); handleDownloadInvoice(); }}
        >
          <Download className="h-4 w-4" />
        </Button>
        <Button
          className="md:hidden"
          size="icon-sm"
          variant="outline"
          aria-label={expanded ? t('collapseAria') : t('expandAria')}
          onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform duration-300', expanded && 'rotate-180')} />
        </Button>
      </BaseCardFooter>

      {/* Mobile expandable — status */}
      <BaseCardExpandable>
        <div className="flex items-center gap-2 border-t border-border/50 px-4 pb-3 pt-2">
          <span className="text-xs text-muted-foreground">{t('statusHeader')}:</span>
          <PaymentStatusBadge status={payment.status} />
        </div>
      </BaseCardExpandable>
    </BaseCard>
  );
}
