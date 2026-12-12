'use client';

import { Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift';
import { usePosCashShiftDialogs } from '@/features/cash-registers/hooks/use-pos-cash-shift-dialogs';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * POS Cash Shift Bar
 *
 * The cash shift next to the branch and the sale number (spec §6.1), in the
 * blueprint bar or in `PosHeader`. Reads `PosCashShiftProvider`, so it never
 * fetches on its own:
 * - outside the flag, in "Sin cajas", or with the first load failed: nothing;
 * - loading: a skeleton;
 * - with a shift: "Caja principal · desde 12/11, 09:12"; a click opens the
 *   shift panel (`PosCashShiftPanel`, mounted once by the POS page);
 * - without one: "Sin turno" and "Abrir caja" (only for whoever can operate);
 * - a reload failed and there is no shift: "Sin turno" and "Abrir caja" next to "Reintentar"; with a shift on the device (opened
 *   without connection), the shift stays in "warning" next to "Reintentar" so it can still be closed.
 * No shortcut of its own (hallazgo 24).
 */
export function PosCashShiftBar() {
  const t = useTranslations('store.cashRegisters.posBar');
  const { status, mode, shift, data, refresh, setOpenDialogOpen } = usePosCashShift();
  const { setPanelOpen } = usePosCashShiftDialogs();

  if (status === 'unavailable') return null;

  if (status === 'loading') {
    return (
      <div className="flex items-center px-2 py-1.5" aria-hidden>
        <Skeleton className="h-5 w-24 rounded bg-zinc-800" />
      </div>
    );
  }

  if (!mode || mode === 'DISABLED') return null;

  // A failed reload with a shift on the device (opened without connection, or the last answer kept): the cashier
  // still has to reach the shift panel to close it, so the shift stays visible (in "warning") next to "Reintentar".
  // Without a shift (the copy kept on the device says so) the cashier can still open one: "Sin turno" and
  // "Abrir caja" next to "Reintentar", so a cold start without connection is not left without the button (row 28).
  if (status === 'error' && !shift) {
    return (
      <div className="flex items-center gap-1.5">
        <Badge size="sm" variant="warning" tooltip={t('loadError')}>{t('noShift')}</Badge>
        {data?.canOperate && (
          <Button type="button" size="xs" startIcon={<Wallet className="size-3.5" />} onClick={() => setOpenDialogOpen(true)}>
            {t('openRegister')}
          </Button>
        )}
        <Button type="button" variant="ghost" size="xs" onClick={() => void refresh()}>
          {t('retry')}
        </Button>
      </div>
    );
  }

  if (shift) {
    const hasLoadError = status === 'error';
    const tooltip = t('shiftTooltip', { register: shift.register.name, branch: shift.branch.name });

    return (
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="h-auto px-1 py-0.5"
          aria-label={t('openPanel', { register: shift.register.name })}
          onClick={() => setPanelOpen(true)}
        >
          <Badge
            size="sm"
            variant={hasLoadError ? 'warning' : 'success'}
            className="max-w-56 truncate"
            tooltip={hasLoadError ? `${tooltip} · ${t('loadError')}` : tooltip}
          >
            {t('withShift', { register: shift.register.name, openedAt: formatShiftOpenedAt(shift.openedAt) })}
          </Badge>
        </Button>
        {hasLoadError && (
          <Button type="button" variant="ghost" size="xs" onClick={() => void refresh()}>
            {t('retry')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Badge size="sm" variant="warning">{t('noShift')}</Badge>
      {data?.canOperate && (
        <Button type="button" size="xs" startIcon={<Wallet className="size-3.5" />} onClick={() => setOpenDialogOpen(true)}>
          {t('openRegister')}
        </Button>
      )}
    </div>
  );
}
