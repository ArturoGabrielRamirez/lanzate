import type { Translate } from '@/features/global/types/translate.types';
import type {
  BranchCashRow,
  BranchCashShiftRow,
  BranchCashSummary,
  BranchCashView,
} from '@/features/stores/types/branch-detail.types';

const formatWhen = (date: Date) =>
  date.toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const shiftValue = (shift: BranchCashShiftRow, t: Translate): string => {
  if (shift.status === 'CONFLICT') return t('detail.cash.shiftConflict');
  if (shift.status === 'OPEN' || !shift.closedAt) return t('detail.cash.shiftOpen', { date: formatWhen(shift.openedAt) });
  return t('detail.cash.shiftClosed', { date: formatWhen(shift.closedAt) });
};

/**
 * The cash card of the branch detail: whether the store works with cash registers and how many this
 * branch has, then its last shifts ("no shifts" when there are none; nothing for who cannot see
 * them). `t` is the `store.branches` translator.
 */
export function buildBranchCashView(summary: BranchCashSummary, canSeeShifts: boolean, t: Translate): BranchCashView {
  const stateRows: BranchCashRow[] = [
    {
      key: 'mode',
      label: t('detail.cash.modeLabel'),
      value: t(`detail.cash.mode.${summary.mode}`),
      muted: summary.mode === 'DISABLED' || undefined,
    },
    {
      key: 'registers',
      label: t('detail.cash.registersLabel'),
      value: summary.registerCount > 0 ? t('detail.cash.registerCount', { count: summary.registerCount }) : t('detail.cash.noRegisters'),
      muted: summary.registerCount === 0 || undefined,
    },
  ];

  if (!canSeeShifts) return { stateRows, shiftRows: [] };

  const shiftRows: BranchCashRow[] =
    summary.shifts.length > 0
      ? summary.shifts.map((shift) => ({
          key: shift.id,
          label: shift.cashierName ? `${shift.registerName} · ${shift.cashierName}` : shift.registerName,
          value: shiftValue(shift, t),
        }))
      : [{ key: 'none', label: t('detail.cash.shiftsTitle'), value: t('detail.cash.noShifts'), muted: true }];

  return { stateRows, shiftRows };
}
