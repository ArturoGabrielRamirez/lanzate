'use client';

import { Lock, Minus, Plus, RefreshCw, Wallet, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { CashMovementList } from '@/features/cash-registers/components/cash-movement-list';
import { PendingSupplierPaymentsList } from '@/features/cash-registers/components/supplier-payments/pending-supplier-payments-list';
import { usePosCashShift } from '@/features/cash-registers/hooks/use-pos-cash-shift';
import { usePosCashShiftDialogs } from '@/features/cash-registers/hooks/use-pos-cash-shift-dialogs';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import {
  SheetDrawer,
  SheetDrawerContent,
  SheetDrawerDescription,
  SheetDrawerHeader,
  SheetDrawerTitle,
} from '@/features/global/components/sheet-drawer/sheet-drawer';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * POS Cash Shift Panel
 *
 * The open shift, from a click on the bar's badge (spec §6.1): sales count,
 * movements (each with its amount), the register's pending supplier
 * payments (with "Pagar", stage 16), "Ingreso / Egreso" and "Cerrar caja". Same `SheetDrawer` pattern
 * as the POS's last-orders drawer. Under a blind close the cashier sees no
 * totals — the owner and supervisors do (Q1): the server already leaves the
 * sums out of what it sends (`applyBlindVisibility`).
 *
 * Mounted once by the POS page. "Ingreso / Egreso" and "Cerrar caja" close
 * the panel and open their dialog, which the page mounts apart.
 */
export function PosCashShiftPanel() {
  const t = useTranslations('store.cashRegisters.shiftPanel');
  const isMobile = useIsMobile();
  const { data, shift, refresh, status } = usePosCashShift();
  const { isPanelOpen, setPanelOpen, openCloseDialog, openMovementDialog, openPaySupplierPaymentDialog } = usePosCashShiftDialogs();
  const canRecordMovements = data?.canRecordMovements ?? false;

  // The freshest movements and totals every time it opens
  useEffect(() => {
    if (isPanelOpen) void refresh();
  }, [isPanelOpen, refresh]);

  return (
    <SheetDrawer open={isPanelOpen} onOpenChange={setPanelOpen}>
      <SheetDrawerContent side="right" hideCloseButton className={isMobile ? undefined : 'w-96 p-0 flex flex-col'}>
        {/* Phone: the standard sheet header (centered), buttons at its edges. Desktop: the panel's own bar
            below, and this header only for screen readers */}
        <SheetDrawerHeader className={isMobile ? undefined : 'sr-only'}>
          <SheetDrawerTitle>
            {shift ? t('heading', { register: shift.register.name, branch: shift.branch.name }) : t('title')}
          </SheetDrawerTitle>
          <SheetDrawerDescription>
            {shift ? t('openedAt', { date: formatShiftOpenedAt(shift.openedAt) }) : t('description')}
          </SheetDrawerDescription>
          {isMobile && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => void refresh()}
                tooltip={t('refresh')}
                aria-label={t('refresh')}
                className="absolute left-3 top-3"
              >
                <RefreshCw size={14} className={status === 'loading' ? 'animate-spin' : undefined} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setPanelOpen(false)}
                tooltip={t('close')}
                aria-label={t('close')}
                className="absolute right-3 top-3"
              >
                <X size={14} />
              </Button>
            </>
          )}
        </SheetDrawerHeader>
        <div className={isMobile ? 'flex max-h-[80dvh] flex-col' : 'flex min-h-0 flex-1 flex-col'}>
          {!isMobile && (
          <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">
                {shift ? t('heading', { register: shift.register.name, branch: shift.branch.name }) : t('title')}
              </span>
              {shift && (
                <span className="text-xs text-muted-foreground">{t('openedAt', { date: formatShiftOpenedAt(shift.openedAt) })}</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => void refresh()} tooltip={t('refresh')} aria-label={t('refresh')}>
                <RefreshCw size={14} className={status === 'loading' ? 'animate-spin' : undefined} />
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => setPanelOpen(false)} tooltip={t('close')} aria-label={t('close')}>
                <X size={14} />
              </Button>
            </div>
          </div>
          )}

          {!shift ? (
            <div className="p-4">
              <EmptyState size="compact" icon={<Wallet />} title={t('noShift')} />
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
                <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">{t('salesCount')}</dt>
                  <dd className="text-right tabular-nums">{shift.salesCount}</dd>
                  {shift.expected && (
                    <>
                      <dt className="text-muted-foreground">{t('expectedCash')}</dt>
                      <dd className="text-right font-semibold tabular-nums">{formatCurrency(shift.expected.cash)}</dd>
                    </>
                  )}
                  {shift.movementsTotal && (
                    <>
                      <dt className="text-muted-foreground">{t('incomeTotal')}</dt>
                      <dd className="text-right tabular-nums">{formatCurrency(shift.movementsTotal.income)}</dd>
                      <dt className="text-muted-foreground">{t('expenseTotal')}</dt>
                      <dd className="text-right tabular-nums">{formatCurrency(shift.movementsTotal.expense)}</dd>
                    </>
                  )}
                </dl>

                <section className="space-y-1" aria-label={t('movementsTitle')}>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('movementsTitle')}</span>
                  <CashMovementList
                    movements={shift.movements}
                    canVoid={canRecordMovements}
                    nested={isMobile}
                    onVoided={() => void refresh()}
                  />
                </section>

                {shift.pendingSupplierPayments.length > 0 && (
                  <section className="space-y-1" aria-label={t('pendingSupplierPaymentsTitle')}>
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t('pendingSupplierPaymentsTitle')}
                    </span>
                    <PendingSupplierPaymentsList
                      payments={shift.pendingSupplierPayments}
                      canPay={canRecordMovements && !shift.clientReferenceId}
                      cashInRegister={shift.expected?.cash}
                      onPay={openPaySupplierPaymentDialog}
                    />
                  </section>
                )}
              </div>

              <div className="flex flex-col gap-2 border-t border-border/60 px-4 py-3">
                {canRecordMovements && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" size="sm" startIcon={<Plus className="size-3.5" />} onClick={() => openMovementDialog('INCOME')}>
                      {t('income')}
                    </Button>
                    <Button type="button" variant="outline" size="sm" startIcon={<Minus className="size-3.5" />} onClick={() => openMovementDialog('EXPENSE')}>
                      {t('expense')}
                    </Button>
                  </div>
                )}
                <Button type="button" startIcon={<Lock className="size-3.5" />} onClick={openCloseDialog}>
                  {t('closeRegister')}
                </Button>
              </div>
            </>
          )}
        </div>
      </SheetDrawerContent>
    </SheetDrawer>
  );
}
