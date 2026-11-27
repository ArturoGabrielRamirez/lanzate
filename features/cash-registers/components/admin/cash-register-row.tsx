'use client';

import { Archive, Banknote, BanknoteArrowDown, BanknoteArrowUp, Lock, Pencil, ReceiptText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  CASH_REGISTER_ROW_GRID_CLASSNAME,
  CASH_REGISTER_STATUS_BADGE_VARIANTS,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegisterRowProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { formatShiftOpenedAt } from '@/features/cash-registers/utils/format-shift-opened-at';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { ViewDetailsButton } from '@/features/global/components/button/view-details-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency } from '@/features/global/utils/format-currency';

/**
 * One register of the cash-registers screen (spec §6.3): name, status, the cash
 * left inside and, when in use, who has it and since when.
 *
 * Actions by permission (spec §7):
 * - supervisor: "Retirar efectivo" on a register without a shift that has cash
 *   (also when blocked by the plan, and in any store mode), and "Aportar
 *   efectivo" on a free register while the store mode isn't "Sin cajas" (§4.17);
 * - supervisor, stage 16: "Asignar pago a proveedor" while the store mode isn't
 *   "Sin cajas" and the register isn't blocked by the plan (spec §4.8), and the
 *   "reservados" line when the register has pending supplier payments;
 * - `can_manage_branches`: rename and archive;
 * - supervisor, on a register in use (stage 13): see the open shift's detail
 *   and close it, whoever's it is (spec §6.3).
 * The server re-checks every one of them.
 */
export function CashRegisterRow({
  register,
  mode,
  showBranch = false,
  canConfigure,
  canSupervise,
  onRename,
  onArchive,
  onMoveCash,
  onCloseShift,
  onAssignSupplierPayment,
  subdomain,
}: CashRegisterRowProps) {
  const t = useTranslations('store.cashRegisters');

  const statusLabel = t(`status.${register.status}`);
  // null: hidden by the blind close for someone who doesn't supervise (spec §4.2 "Listar").
  const cashLabel = register.lastClosedCash === null ? t('row.cashHidden') : formatCurrency(register.lastClosedCash);
  const cashierLabel = register.openShift ? (register.cashierName ?? t('row.unknownCashier')) : null;
  const sinceLabel = register.openShift ? t('row.since', { date: formatShiftOpenedAt(register.openShift.openedAt) }) : null;

  const hasNoShift = register.status !== 'IN_USE';
  const canWithdraw = canSupervise && hasNoShift && (register.lastClosedCash ?? 0) > 0;
  const canContribute = canSupervise && register.status === 'FREE' && mode !== 'DISABLED';
  const canAssignSupplierPayment = canSupervise && mode !== 'DISABLED' && register.status !== 'PLAN_BLOCKED';
  const reservedLabel =
    register.pendingSupplierPayments.length > 0
      ? t('row.reserved', {
          amount: formatCurrency(Math.round(register.pendingSupplierPayments.reduce((sum, payment) => sum + payment.assignedAmount, 0) * 100) / 100),
        })
      : null;
  const openShiftId = canSupervise && register.status === 'IN_USE' ? (register.openShift?.id ?? null) : null;

  return (
    <IndustrialTableRow gridClassName={CASH_REGISTER_ROW_GRID_CLASSNAME}>
      <BaseCardHeader
        icon={<Banknote className="size-4 text-muted-foreground" />}
        title={<span className="text-sm font-medium">{register.name}</span>}
        description={
          <>
            {showBranch && <span className="block truncate text-xs text-muted-foreground">{register.branchName}</span>}
            {/* Below md the status and cash columns are hidden: keep them readable here. */}
            <span className="flex flex-wrap items-center gap-2 md:hidden">
              <Badge size="sm" variant={CASH_REGISTER_STATUS_BADGE_VARIANTS[register.status]}>
                {statusLabel}
              </Badge>
              <Text as="span" size="caption" mono>{cashLabel}</Text>
            </span>
            {cashierLabel && (
              <span className="block truncate text-xs text-muted-foreground xl:hidden">
                {cashierLabel} · {sinceLabel}
              </span>
            )}
            {reservedLabel && <span className="block truncate text-xs text-muted-foreground">{reservedLabel}</span>}
          </>
        }
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Badge size="sm" variant={CASH_REGISTER_STATUS_BADGE_VARIANTS[register.status]}>
          {statusLabel}
        </Badge>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <Text as="span" size="xs" mono tone="inherit">{cashLabel}</Text>
      </BaseCardContent>

      <BaseCardContent className="hidden flex-col justify-center gap-0.5 xl:flex">
        {cashierLabel ? (
          <>
            <span className="truncate text-xs">{cashierLabel}</span>
            <span className="text-xs text-muted-foreground">{sinceLabel}</span>
          </>
        ) : (
          <span className="text-center text-xs text-muted-foreground">—</span>
        )}
      </BaseCardContent>

      <BaseCardFooter align="center">
        <div className="flex items-center gap-1">
          {openShiftId && (
            <>
              <ViewDetailsButton
                href={cashShiftDetailHref(subdomain, openShiftId)}
                size="icon-xs"
                variant="ghost"
                label={t('row.viewShiftAria', { name: register.name })}
              />
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={() => onCloseShift(register)}
                aria-label={t('row.closeShiftAria', { name: register.name })}
                tooltip={t('actions.closeShift')}
              >
                <Lock className="size-3.5" />
              </Button>
            </>
          )}
          {canWithdraw && (
            <Button
              size="icon-xs"
              variant="ghost"
              onClick={() => onMoveCash(register, 'withdraw')}
              aria-label={t('row.withdrawAria', { name: register.name })}
              tooltip={t('actions.withdraw')}
            >
              <BanknoteArrowDown className="size-3.5" />
            </Button>
          )}
          {canContribute && (
            <Button
              size="icon-xs"
              variant="ghost"
              onClick={() => onMoveCash(register, 'contribute')}
              aria-label={t('row.contributeAria', { name: register.name })}
              tooltip={t('actions.contribute')}
            >
              <BanknoteArrowUp className="size-3.5" />
            </Button>
          )}
          {canAssignSupplierPayment && (
            <Button
              size="icon-xs"
              variant="ghost"
              onClick={() => onAssignSupplierPayment(register)}
              aria-label={t('row.assignSupplierPaymentAria', { name: register.name })}
              tooltip={t('actions.assignSupplierPayment')}
            >
              <ReceiptText className="size-3.5" />
            </Button>
          )}
          {canConfigure && (
            <>
              <Button
                size="icon-xs"
                variant="ghost"
                onClick={() => onRename(register)}
                aria-label={t('row.renameAria', { name: register.name })}
                tooltip={t('actions.rename')}
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                size="icon-xs"
                variant="ghost"
                className="text-destructive! hover:text-destructive!"
                onClick={() => onArchive(register)}
                aria-label={t('row.archiveAria', { name: register.name })}
                tooltip={t('actions.archive')}
              >
                <Archive className="size-3.5" />
              </Button>
            </>
          )}
        </div>
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
