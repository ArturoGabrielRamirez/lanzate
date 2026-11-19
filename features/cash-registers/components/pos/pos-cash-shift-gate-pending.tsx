'use client';

import { useTranslations } from 'next-intl';

import type { PosCashShiftGatePendingProps } from '@/features/cash-registers/types/cash-registers.types';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * POS Cash Shift Gate Pending
 *
 * Shown in the sale area while the shift loads in a store last seen in
 * "Obligatorio" (`isSaleGatePending`, stage 20 manual test): what comes next
 * is either the sale screen or "Para vender, abrí una caja", so there is no
 * shape to draw a skeleton of — a spinner says it is checking.
 */
export function PosCashShiftGatePending({ className }: PosCashShiftGatePendingProps) {
  const t = useTranslations('store.cashRegisters.requiredState');

  return (
    <div className={cn('flex flex-1 items-center justify-center', className)}>
      <Spinner size="md" label={t('checking')} />
    </div>
  );
}
