'use client';

import { ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { BalanceStoreExpenseItem, StoreExpenseListProps } from '@/features/cash-registers/types/cash-registers.types';
import { formatBalanceDay } from '@/features/cash-registers/utils/format-balance-day';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { IndustrialCard } from '@/features/global/components/industrial-card';
import { ImageLightbox } from '@/features/global/components/media/image-lightbox/image-lightbox';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Store Expense List (stage 18, spec §4.15)
 *
 * The balance's off-drawer expenses one by one, newest day first: category,
 * day and branch ("Toda la tienda" without one), reason, description, amount,
 * the receipt photo (opened in an `ImageLightbox`) and "Anular". A voided one
 * stays, struck through with its void reason, like a voided movement in the
 * shift detail; it no longer counts in the totals or the result.
 */
export function StoreExpenseList({ items, onVoid }: StoreExpenseListProps) {
  const t = useTranslations('store.analytics.balance.storeExpenses');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const [receiptOf, setReceiptOf] = useState<BalanceStoreExpenseItem | null>(null);

  return (
    <IndustrialCard tag={t('listTitle')} contentClassName="p-3">
      <ul className="divide-y divide-border/40">
        {items.map((item) => {
          const voided = item.voidedAt !== null;
          return (
            <li key={item.id} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={cn('font-medium', voided && 'text-muted-foreground line-through')}>{tCategory(item.category)}</span>
                  {voided && <Badge variant="muted">{t('voided')}</Badge>}
                </div>
                <Text size="caption">
                  {formatBalanceDay(item.spentDay)} · {item.branchName ?? t('wholeStore')}
                </Text>
                <Text size="xs" tone="inherit" className="break-words">{item.reason}</Text>
                {item.description && <Text size="caption" className="break-words">{item.description}</Text>}
                {voided && item.voidReason && (
                  <Text size="caption" className="break-words">{t('voidReason', { reason: item.voidReason })}</Text>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                <Text as="span" size="xs" mono tone={voided ? 'muted' : 'inherit'} className={cn('mr-1', voided && 'line-through')}>
                  {formatCurrency(item.amount)}
                </Text>
                {item.receiptUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('receipt')}
                    tooltip={t('receipt')}
                    onClick={() => setReceiptOf(item)}
                  >
                    <ImageIcon className="size-4" aria-hidden="true" />
                  </Button>
                )}
                {!voided && (
                  <Button type="button" variant="ghost" size="xs" aria-label={t('voidAria', { reason: item.reason })} onClick={() => onVoid(item)}>
                    {t('void')}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {receiptOf?.receiptUrl && (
        <ImageLightbox
          open
          onOpenChange={(open) => !open && setReceiptOf(null)}
          src={receiptOf.receiptUrl}
          alt={t('receiptAlt', { reason: receiptOf.reason })}
          title={t('receiptAlt', { reason: receiptOf.reason })}
        />
      )}
    </IndustrialCard>
  );
}
