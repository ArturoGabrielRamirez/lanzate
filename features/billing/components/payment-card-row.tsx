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

import { Download, Receipt } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { PaymentStatusBadge } from '@/features/billing/components/payment-status-badge';
import { BILLING_HISTORY_ROW_GRID_CLASSNAME } from '@/features/billing/constants';
import { INVOICE_API_PATH } from '@/features/billing/constants/invoice.constants';
import type { Payment } from '@/features/billing/types/billing';
import { Avatar } from '@/features/global/components/avatar/avatar';
import {
  BaseCardContent,
  BaseCardExpandable,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Money } from '@/features/global/components/money/money';
import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDate } from '@/features/global/utils';

export function PaymentCardRow({ payment }: { payment: Payment }) {
  const t = useTranslations('billing.table');
  const [expanded, setExpanded] = useState(false);

  const handleDownloadInvoice = () => {
    window.open(`${INVOICE_API_PATH}${payment.id}`, '_blank');
  };

  return (
    <IndustrialTableRow
      gridClassName={BILLING_HISTORY_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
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
          <Text as="span" size="sm" tone="foreground" weight="medium" mono tabular>
            {formatDisplayDate(payment.paidAt || payment.createdAt)}
          </Text>
        }
        description={
          <Text as="span" size="caption" mono>
            {payment.mercadopagoPaymentId ? `#${String(payment.mercadopagoPaymentId).slice(-8)}` : '—'}
          </Text>
        }
        action={
          <Money amount={Number(payment.amount)} currency={payment.currency} />
        }
      />

      {/* Col 2: Status — desktop only, revealed via expand on mobile */}
      <BaseCardContent className="hidden items-center justify-center md:flex">
        <PaymentStatusBadge status={payment.status} />
      </BaseCardContent>

      {/* Col 3: Actions */}
      <BaseCardFooter align="center" className="gap-1.5">
        <Button
          size="icon-xs"
          variant="outline"
          tooltip={t('downloadInvoice')}
          aria-label={t('downloadInvoice')}
          data-row-interactive="true"
          onClick={(e) => { e.stopPropagation(); handleDownloadInvoice(); }}
        >
          <Download />
        </Button>
        <ExpandToggleButton
          variant="outline"
          isExpanded={expanded}
          onToggle={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
          aria-label={expanded ? t('collapseAria') : t('expandAria')}
          className="md:hidden"
        />
      </BaseCardFooter>

      {/* Mobile expandable — status */}
      <BaseCardExpandable>
        <div className="flex items-center gap-2 border-t border-border/50 px-4 pb-3 pt-2">
          <span className="text-xs text-muted-foreground">{t('statusHeader')}:</span>
          <PaymentStatusBadge status={payment.status} />
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
