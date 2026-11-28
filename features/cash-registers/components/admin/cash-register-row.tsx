'use client';

import { Archive, Banknote, BanknoteArrowDown, BanknoteArrowUp, Eye, Lock, Pencil, ReceiptText } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { CASH_REGISTER_STATUS_TONE } from '@/features/cash-registers/constants/cash-register-status.constants';
import { CASH_REGISTER_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegisterRowProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Money } from '@/features/global/components/money/money';
import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { Text } from '@/features/global/components/typography/text/text';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';
import { formatMoney } from '@/features/global/utils/format-money';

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
 * - `can_manage_branches`: rename and archive (archive, being destructive, lives in the row's menu);
 * - supervisor, on a register in use (stage 13): see the open shift's detail
 *   and close it, whoever's it is (spec §6.3).
 * The server re-checks every one of them.
 *
 * Under the name, a register that isn't in use says when it was last opened
 * (`lastShiftOpenedAt`) or that it never was; one in use shows who has it and since when.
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
  const statusTone = CASH_REGISTER_STATUS_TONE[register.status];
  // null: hidden by the blind close for someone who doesn't supervise (spec §4.2 "Listar").
  const cashLabel = register.lastClosedCash === null ? t('row.cashHidden') : formatMoney(register.lastClosedCash);
  const cashierLabel = register.openShift ? (register.cashierName ?? t('row.unknownCashier')) : null;
  const sinceLabel = register.openShift ? t('row.since', { date: formatDisplayDateTime(register.openShift.openedAt) }) : null;
  const lastOpeningLabel =
    register.status === 'IN_USE'
      ? null
      : register.lastShiftOpenedAt
        ? t('row.lastOpening', { date: formatDisplayDateTime(register.lastShiftOpenedAt) })
        : t('row.neverOpened');

  const hasNoShift = register.status !== 'IN_USE';
  const canWithdraw = canSupervise && hasNoShift && (register.lastClosedCash ?? 0) > 0;
  const canContribute = canSupervise && register.status === 'FREE' && mode !== 'DISABLED';
  const canAssignSupplierPayment = canSupervise && mode !== 'DISABLED' && register.status !== 'PLAN_BLOCKED';
  const reservedLabel =
    register.pendingSupplierPayments.length > 0
      ? t('row.reserved', {
          amount: formatMoney(Math.round(register.pendingSupplierPayments.reduce((sum, payment) => sum + payment.assignedAmount, 0) * 100) / 100),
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
              <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
              <Text as="span" size="caption" mono>{cashLabel}</Text>
            </span>
            {cashierLabel && (
              <span className="block truncate text-xs text-muted-foreground xl:hidden">
                {cashierLabel} · {sinceLabel}
              </span>
            )}
            {lastOpeningLabel && <span className="block truncate text-xs text-muted-foreground">{lastOpeningLabel}</span>}
            {reservedLabel && <span className="block truncate text-xs text-muted-foreground">{reservedLabel}</span>}
          </>
        }
      />

      <BaseCardContent className="hidden items-center justify-center md:flex">
        <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
      </BaseCardContent>

      <BaseCardContent className="hidden items-center justify-center md:flex">
        {register.lastClosedCash === null ? (
          <Text as="span" size="xs" mono tone="inherit">{cashLabel}</Text>
        ) : (
          <Money amount={register.lastClosedCash} />
        )}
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

      <BaseCardFooter align="center" className="gap-1.5">
        <RowActions
          menuTitle={t('row.moreOptionsAria')}
          menuDescription={[register.name, register.branchName].join(' · ')}
          actions={[
            {
              key: 'view-shift',
              kind: 'view',
              label: t('row.viewShiftAria', { name: register.name }),
              icon: <Eye />,
              href: openShiftId ? cashShiftDetailHref(subdomain, openShiftId) : undefined,
              hidden: !openShiftId,
            },
            {
              key: 'close-shift',
              label: t('row.closeShiftAria', { name: register.name }),
              icon: <Lock />,
              hidden: !openShiftId,
              onSelect: () => onCloseShift(register),
            },
            {
              key: 'withdraw',
              label: t('row.withdrawAria', { name: register.name }),
              icon: <BanknoteArrowDown />,
              hidden: !canWithdraw,
              onSelect: () => onMoveCash(register, 'withdraw'),
            },
            {
              key: 'contribute',
              label: t('row.contributeAria', { name: register.name }),
              icon: <BanknoteArrowUp />,
              hidden: !canContribute,
              onSelect: () => onMoveCash(register, 'contribute'),
            },
            {
              key: 'assign-supplier-payment',
              label: t('row.assignSupplierPaymentAria', { name: register.name }),
              icon: <ReceiptText />,
              hidden: !canAssignSupplierPayment,
              onSelect: () => onAssignSupplierPayment(register),
            },
            {
              key: 'rename',
              kind: 'edit',
              label: t('row.renameAria', { name: register.name }),
              icon: <Pencil />,
              hidden: !canConfigure,
              onSelect: () => onRename(register),
            },
            {
              key: 'archive',
              label: t('row.archiveAria', { name: register.name }),
              icon: <Archive />,
              destructive: true,
              hidden: !canConfigure,
              onSelect: () => onArchive(register),
            },
          ]}
        />
      </BaseCardFooter>
    </IndustrialTableRow>
  );
}
