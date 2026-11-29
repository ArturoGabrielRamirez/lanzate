'use client';

import { Archive, Banknote, BanknoteArrowDown, BanknoteArrowUp, Clock3, Eye, Lock, Pencil, ReceiptText, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { CASH_REGISTER_STATUS_TONE } from '@/features/cash-registers/constants/cash-register-status.constants';
import { CASH_REGISTER_ROW_GRID_CLASSNAME } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegisterRowProps } from '@/features/cash-registers/types/cash-registers.types';
import { cashShiftDetailHref } from '@/features/cash-registers/utils/cash-shift-detail-href';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { ExpandToggleButton } from '@/features/global/components/button/expand-toggle-button';
import { IndustrialTableRow } from '@/features/global/components/industrial-table';
import { Money } from '@/features/global/components/money/money';
import { RowActions } from '@/features/global/components/row-actions/row-actions';
import { StatusBadge } from '@/features/global/components/status-badge/status-badge';
import { Text } from '@/features/global/components/typography/text/text';
import { ROW_ACTION_BUTTON_SIZE, ROW_ACTION_BUTTON_VARIANT } from '@/features/global/constants/row-actions.constants';
import { formatDisplayDateTime } from '@/features/global/utils/format-display-date';
import { formatMoney } from '@/features/global/utils/format-money';

/**
 * One register of the cash-registers screen (spec §6.3): name, status, the cash
 * left inside and, when in use, who has it and since when.
 *
 * Actions by permission (spec §7); permissions hide an action, a state that
 * doesn't allow it shows it disabled with the reason as its tooltip:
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
  const tDetails = useTranslations('store.cashRegisters.row.details');
  const [expanded, setExpanded] = useState(false);
  const expandableId = `cash-register-${register.id}`;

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

  const isInUse = register.status === 'IN_USE';
  const isBlocked = register.status === 'PLAN_BLOCKED';
  const modeDisabled = mode === 'DISABLED';
  // Permission gates hide an action; a state that doesn't allow it only disables it, with the reason as tooltip
  const openShiftId = isInUse ? (register.openShift?.id ?? null) : null;
  const noOpenShiftReason = openShiftId ? undefined : t('row.noOpenShiftReason');
  const withdrawReason = isInUse
    ? t('row.withdrawInUseReason')
    : register.lastClosedCash !== null && register.lastClosedCash <= 0
      ? t('row.withdrawNoCashReason')
      : undefined;
  const contributeReason = isInUse
    ? t('row.contributeInUseReason')
    : isBlocked
      ? t('row.contributeBlockedReason')
      : modeDisabled
        ? t('row.modeDisabledReason')
        : undefined;
  const assignReason = modeDisabled ? t('row.modeDisabledReason') : isBlocked ? t('row.assignBlockedReason') : undefined;
  const reservedLabel =
    register.pendingSupplierPayments.length > 0
      ? t('row.reserved', {
          amount: formatMoney(Math.round(register.pendingSupplierPayments.reduce((sum, payment) => sum + payment.assignedAmount, 0) * 100) / 100),
        })
      : null;

  const reservedTotal = register.pendingSupplierPayments.reduce(
    (sum, payment) => sum + payment.assignedAmount,
    0,
  );

  return (
    <IndustrialTableRow
      gridClassName={CASH_REGISTER_ROW_GRID_CLASSNAME}
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      <BaseCardHeader
        icon={
          <Avatar shape="square" size="md" alt={register.name}>
            <Banknote className="size-5" />
          </Avatar>
        }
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
          menuTitle={t('row.moreOptionsAria', { name: register.name })}
          menuDescription={[register.name, register.branchName].join(' · ')}
          actions={[
            {
              key: 'view-shift',
              kind: 'view',
              label: t('row.viewShiftAria', { name: register.name }),
              icon: <Eye />,
              href: openShiftId ? cashShiftDetailHref(subdomain, openShiftId) : undefined,
              hidden: !canSupervise,
              disabled: !openShiftId,
              disabledReason: noOpenShiftReason,
            },
            {
              key: 'close-shift',
              label: t('row.closeShiftAria', { name: register.name }),
              icon: <Lock />,
              hidden: !canSupervise,
              disabled: !openShiftId,
              disabledReason: noOpenShiftReason,
              onSelect: () => onCloseShift(register),
            },
            {
              key: 'withdraw',
              label: t('row.withdrawAria', { name: register.name }),
              icon: <BanknoteArrowDown />,
              hidden: !canSupervise,
              disabled: withdrawReason !== undefined,
              disabledReason: withdrawReason,
              onSelect: () => onMoveCash(register, 'withdraw'),
            },
            {
              key: 'contribute',
              label: t('row.contributeAria', { name: register.name }),
              icon: <BanknoteArrowUp />,
              hidden: !canSupervise,
              disabled: contributeReason !== undefined,
              disabledReason: contributeReason,
              onSelect: () => onMoveCash(register, 'contribute'),
            },
            {
              key: 'assign-supplier-payment',
              label: t('row.assignSupplierPaymentAria', { name: register.name }),
              icon: <ReceiptText />,
              hidden: !canSupervise,
              disabled: assignReason !== undefined,
              disabledReason: assignReason,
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
        <ExpandToggleButton
          variant={ROW_ACTION_BUTTON_VARIANT}
          size={ROW_ACTION_BUTTON_SIZE}
          isExpanded={expanded}
          onToggle={(event) => {
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
          aria-controls={expandableId}
          aria-label={expanded ? tDetails('collapse') : tDetails('expand')}
          data-row-interactive="true"
        />
      </BaseCardFooter>

      <BaseCardExpandable id={expandableId}>
        <div className="grid gap-4 border-t border-border/50 px-4 pb-3 pt-3 md:grid-cols-2">
          <div className="flex flex-col gap-2 md:hidden">
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {tDetails('registerInfo')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {showBranch && <span className="text-xs text-muted-foreground">{register.branchName}</span>}
              <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
              {register.lastClosedCash !== null && <Money amount={register.lastClosedCash} />}
            </div>
            {cashierLabel && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <UserRound className="h-3.5 w-3.5" />
                <span>{cashierLabel} · {sinceLabel}</span>
              </div>
            )}
            <span className="text-xs text-muted-foreground">{lastOpeningLabel}</span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5" />
              {tDetails('shiftActivity')}
            </div>
            {openShiftId && register.openShift ? (
              <div className="rounded-md border border-border/60 px-3 py-2">
                <div className="text-sm font-medium">{cashierLabel ?? t('row.unknownCashier')}</div>
                <div className="text-xs text-muted-foreground">{tDetails('openSince', { date: formatDisplayDateTime(register.openShift.openedAt) })}</div>
                {reservedLabel && <div className="mt-1 text-xs text-muted-foreground">{reservedLabel}</div>}
              </div>
            ) : (
              <div className="rounded-md border border-border/60 px-3 py-2">
                <div className="text-xs text-muted-foreground">{tDetails('noOpenShift')}</div>
                {reservedLabel && <div className="mt-1 text-xs text-muted-foreground">{reservedLabel}</div>}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              <ReceiptText className="h-3.5 w-3.5" />
              {tDetails('supplierPayments')}
            </div>
            {register.pendingSupplierPayments.length > 0 ? (
              <>
                <div className="text-sm font-semibold tabular-nums">{formatMoney(reservedTotal)}</div>
                <div className="flex flex-col divide-y divide-border/60 rounded-md border border-border/60">
                  {register.pendingSupplierPayments.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="truncate text-xs">{payment.supplierName}</span>
                      <span className="text-xs font-medium tabular-nums">{formatMoney(payment.assignedAmount)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <span className="text-xs text-muted-foreground">{tDetails('noSupplierPayments')}</span>
            )}
          </div>
        </div>
      </BaseCardExpandable>
    </IndustrialTableRow>
  );
}
