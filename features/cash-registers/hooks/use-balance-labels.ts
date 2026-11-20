'use client';

import { useTranslations } from 'next-intl';

import type { BalanceLabelFunctions } from '@/features/cash-registers/types/cash-registers.types';

/**
 * Use Balance Labels
 *
 * The names the balance shows for each line (stage 17): payment groups and
 * methods (the custom method's own name when it has one), refund mediums,
 * movement types and categories ("Retirar efectivo" / "Aportar efectivo" for
 * the between-shifts ones), result and information lines, and the note of each
 * information line. The screen and the CSV use the same ones.
 */
export function useBalanceLabels(): BalanceLabelFunctions {
  const t = useTranslations('store.analytics.balance');
  const tMethod = useTranslations('orders.paymentMethod');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const tType = useTranslations('store.cashRegisters.movementTypes');

  return {
    groupName: (group) => t(`groups.${group}`),
    methodName: (line) => line.methodLabel ?? tMethod(line.method),
    mediumName: (medium) => t(`mediums.${medium}`),
    movementTypeName: (type) => tType(type),
    movementName: (line) => {
      if (line.betweenShifts && line.category === 'OWNER_WITHDRAWAL') return t('movements.betweenShiftsWithdrawal');
      if (line.betweenShifts && line.category === 'OWNER_CONTRIBUTION') return t('movements.betweenShiftsContribution');
      return tCategory(line.category);
    },
    categoryName: (category) => tCategory(category),
    cashierName: (name) => name ?? t('unknownCashier'),
    resultLineName: (line) => {
      if (line.kind !== 'EXPENSE') return t(`result.lines.${line.kind}`);
      const category = tCategory(line.category);
      return line.source === 'DRAWER' ? t('result.lines.expenseDrawer', { category }) : t('result.lines.expenseOutside', { category });
    },
    infoLineName: (line) => {
      if (line.source === 'BETWEEN_SHIFTS') return t('result.info.lineBetweenShifts');
      const category = tCategory(line.category);
      return line.source === 'DRAWER' ? t('result.info.lineDrawer', { category }) : t('result.info.lineOutside', { category });
    },
    infoNote: (line) => t(`result.info.notes.${line.treatment}`),
  };
}
