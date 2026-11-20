'use client';

import { Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift';
import type { PosCashShiftRequiredStateProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';

/**
 * POS Cash Shift Required State
 *
 * "Obligatorio" without a shift (spec §6.1): the sale area shows this instead
 * of the search and the cart, for everyone but the owner — supervisors too,
 * since the server only lets the owner sell "sin caja" (§4.0 resolver). The
 * owner keeps selling and sees "Sin turno" in the bar. Renders nothing when
 * the POS can sell (`isSaleBlocked` false), so the page can always mount it.
 */
export function PosCashShiftRequiredState({ className }: PosCashShiftRequiredStateProps) {
  const t = useTranslations('store.cashRegisters.requiredState');
  const { isSaleBlocked, data, setOpenDialogOpen } = usePosCashShift();

  if (!isSaleBlocked) return null;

  const canOperate = !!data?.canOperate;

  return (
    <EmptyState
      icon={<Wallet className="h-5 w-5" />}
      iconVariant="warning"
      title={t('title')}
      description={canOperate ? t('description') : t('noPermission')}
      action={
        canOperate ? (
          <Button type="button" startIcon={<Wallet className="size-4" />} onClick={() => setOpenDialogOpen(true)}>
            {t('openRegister')}
          </Button>
        ) : undefined
      }
      className={className}
    />
  );
}
