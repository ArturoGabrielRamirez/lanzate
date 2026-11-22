'use client';

import { Banknote, Plus, SearchX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsString, useQueryStates } from 'nuqs';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { archiveCashRegisterAction } from '@/features/cash-registers/actions/archive-cash-register.action';
import { CashRegisterFormDialog } from '@/features/cash-registers/components/admin/cash-register-form-dialog';
import { CashRegisterListColumnHeader } from '@/features/cash-registers/components/admin/cash-register-list-column-header';
import { CashRegisterRow } from '@/features/cash-registers/components/admin/cash-register-row';
import { CashRegistersFilters } from '@/features/cash-registers/components/admin/cash-registers-filters';
import { CloseForeignCashShiftDialog } from '@/features/cash-registers/components/admin/close-foreign-cash-shift-dialog';
import { ConflictShiftsCard } from '@/features/cash-registers/components/admin/conflict-shifts-card';
import { RegisterCashBetweenShiftsDialog } from '@/features/cash-registers/components/admin/register-cash-between-shifts-dialog';
import { StaleShiftsCard } from '@/features/cash-registers/components/admin/stale-shifts-card';
import { CancelSupplierPaymentDialog } from '@/features/cash-registers/components/supplier-payments/cancel-supplier-payment-dialog';
import { PaySupplierPaymentDialog } from '@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog';
import { SupplierPaymentFormDialog } from '@/features/cash-registers/components/supplier-payments/supplier-payment-form-dialog';
import { SupplierPaymentsTable } from '@/features/cash-registers/components/supplier-payments/supplier-payments-table';
import {
  CASH_REGISTER_LIST_DEFAULT_SORT,
  CASH_REGISTER_MODE_BADGE_VARIANTS,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type {
  CashRegisterFormDialogTarget,
  CashRegisterListFilters,
  CashShiftPendingSupplierPaymentRow,
  CashRegisterScreenRow,
  CashRegistersPageContentProps,
  RegisterCashBetweenShiftsDialogMode,
  SupplierPaymentFormDialogTarget,
} from '@/features/cash-registers/types/cash-registers.types';
import { filterCashRegisters } from '@/features/cash-registers/utils/filter-cash-registers';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { useRouter } from '@/i18n/navigation';

/**
 * The cash-registers screen (spec §6.3, stage 6): a filter row (search and
 * the Filters dialog, values in the URL, see `filterCashRegisters`) with the
 * store's cash mode as a badge and "Nueva caja" at its right end, and one
 * table with every register (each row names its branch when the store has
 * more than one) and its actions. The cash settings live in `settings/pos` and the shift
 * history in its own page (`operations/cash-shifts`).
 *
 * Creating, renaming and archiving need the owner or `can_manage_branches`;
 * someone who only supervises sees the registers, "Retirar efectivo" and
 * "Aportar efectivo". After every change the route is refreshed, so the
 * tables show what the server has.
 *
 * Stage 13, for the owner and supervisors: the card of shifts open for more
 * than 24 h and "Cerrar turno" on a register in use (someone else's shift,
 * with the POS's close dialog).
 *
 * Stage 19 (Horacio's decision (a)), for the owner and supervisors: the card
 * of unclosed "choque sin conexión" shifts, each with "Cerrar turno" (the
 * same close dialog).
 *
 * Stage 16 (spec §4.8), for supervisors: "Asignar pago a proveedor" on each
 * register and, under a branch's registers, the table of its pending supplier
 * payments (correct, cancel, and pay on a register in use).
 */
export function CashRegistersPageContent({
  storeId,
  settings,
  branches,
  registers,
  canConfigure,
  canSupervise,
  canRecordMovements,
  subdomain,
  staleShifts,
  conflictShifts = [],
}: CashRegistersPageContentProps) {
  const t = useTranslations();
  const tCash = useTranslations('store.cashRegisters');
  const router = useRouter();
  const [isArchiving, startArchiving] = useTransition();
  const [filters, setFilters] = useQueryStates({
    search: parseAsString.withDefault(''),
    branchId: parseAsString.withDefault(''),
    status: parseAsString.withDefault(''),
    pending: parseAsString.withDefault(''),
    sort: parseAsString.withDefault(CASH_REGISTER_LIST_DEFAULT_SORT),
  });

  const [formTarget, setFormTarget] = useState<CashRegisterFormDialogTarget | null>(null);
  const [cashTarget, setCashTarget] = useState<{ register: CashRegisterScreenRow; mode: RegisterCashBetweenShiftsDialogMode } | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CashRegisterScreenRow | null>(null);
  // The shift being closed from this screen (someone else's, stage 13)
  const [closeShiftId, setCloseShiftId] = useState<string | null>(null);
  // Stage 16: assign / correct, cancel and pay a pending supplier payment
  const [supplierFormTarget, setSupplierFormTarget] = useState<SupplierPaymentFormDialogTarget | null>(null);
  const [paymentToCancel, setPaymentToCancel] = useState<CashShiftPendingSupplierPaymentRow | null>(null);
  const [paymentToPay, setPaymentToPay] = useState<CashShiftPendingSupplierPaymentRow | null>(null);

  const refresh = () => router.refresh();

  // The pending filter only means something to supervisors (nobody else gets the payments)
  const listFilters: CashRegisterListFilters = { ...filters, pending: canSupervise ? filters.pending : '' };
  const visibleRegisters = filterCashRegisters(registers, listFilters);
  const isFiltered =
    listFilters.search !== '' || listFilters.branchId !== '' || listFilters.status !== '' || listFilters.pending !== '';
  // "Nueva caja" starts on the filtered branch, else the main one (the dialog lets you change it)
  const createBranchId = listFilters.branchId || (branches.find((branch) => branch.isMain) ?? branches[0])?.id;
  const clearFilters = () => void setFilters(null);

  function handleConfirmArchive() {
    if (!archiveTarget) return;
    startArchiving(async () => {
      const result = await archiveCashRegisterAction({ registerId: archiveTarget.id });
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success(translateMessageKey(result.message, t, tCash('archiveDialog.done')));
        refresh();
      }
      setArchiveTarget(null);
    });
  }

  return (
    <div className="flex grow flex-col gap-6">
      {canSupervise && <ConflictShiftsCard shifts={conflictShifts} subdomain={subdomain} onCloseShift={setCloseShiftId} />}
      {canSupervise && <StaleShiftsCard shifts={staleShifts} subdomain={subdomain} onCloseShift={setCloseShiftId} />}

      <CashRegistersFilters
        filters={listFilters}
        onChange={(patch) => void setFilters(patch)}
        onClear={clearFilters}
        branches={branches}
        canSupervise={canSupervise}
        trailing={
          <>
            <span className="hidden text-sm text-muted-foreground md:inline">{tCash('settings.modeLabel')}</span>
            <Badge size="sm" variant={CASH_REGISTER_MODE_BADGE_VARIANTS[settings.mode]}>
              {tCash(`modes.${settings.mode}.label`)}
            </Badge>
            {canConfigure && createBranchId && (
              <Button
                variant="default"
                size="field"
                aria-label={tCash('actions.create')}
                onClick={() => setFormTarget({ kind: 'create', branchId: createBranchId })}
              >
                <Plus className="h-4 w-4" />
                <span className="hidden text-xs font-medium md:block">{tCash('actions.create')}</span>
              </Button>
            )}
          </>
        }
      />

      {branches.length === 0 ? (
        <EmptyState icon={<Banknote className="h-4 w-4" />} title={tCash('noBranches')} />
      ) : visibleRegisters.length === 0 ? (
        <EmptyState
          icon={isFiltered ? <SearchX className="h-4 w-4" /> : <Banknote className="h-4 w-4" />}
          title={isFiltered ? tCash('list.emptyFiltered') : tCash('list.empty')}
        />
      ) : (
        <>
          <IndustrialTableShell>
            <CashRegisterListColumnHeader />
            <div className="flex flex-col divide-y divide-border">
              {visibleRegisters.map((register) => (
                // The wrapper carries the divider: IndustrialTableRow's border-0 would cancel it
                <div key={register.id}>
                  <CashRegisterRow
                    register={register}
                    mode={settings.mode}
                    showBranch={branches.length > 1}
                    canConfigure={canConfigure}
                    canSupervise={canSupervise}
                    onRename={(target) => setFormTarget({ kind: 'rename', register: target })}
                    onArchive={setArchiveTarget}
                    onMoveCash={(target, mode) => setCashTarget({ register: target, mode })}
                    onCloseShift={(target) => setCloseShiftId(target.openShift?.id ?? null)}
                    onAssignSupplierPayment={(target) => setSupplierFormTarget({ kind: 'assign', register: target })}
                    subdomain={subdomain}
                  />
                </div>
              ))}
            </div>
          </IndustrialTableShell>

          {canSupervise && visibleRegisters.some((register) => register.pendingSupplierPayments.length > 0) && (
            <SupplierPaymentsTable
              registers={visibleRegisters}
              canRecordMovements={canRecordMovements}
              onEdit={(payment) => setSupplierFormTarget({ kind: 'edit', payment })}
              onCancel={setPaymentToCancel}
              onPay={setPaymentToPay}
            />
          )}
        </>
      )}

      {closeShiftId && (
        <CloseForeignCashShiftDialog
          key={closeShiftId}
          shiftId={closeShiftId}
          storeId={storeId}
          subdomain={subdomain}
          onOpenChange={(open) => {
            if (open) return;
            setCloseShiftId(null);
            refresh();
          }}
        />
      )}

      {formTarget && (
        <CashRegisterFormDialog
          key={formTarget.kind === 'create' ? `create-${formTarget.branchId}` : `rename-${formTarget.register.id}`}
          storeId={storeId}
          target={formTarget}
          branches={branches}
          onOpenChange={(open) => { if (!open) setFormTarget(null); }}
          onDone={refresh}
        />
      )}

      {cashTarget && (
        <RegisterCashBetweenShiftsDialog
          key={`${cashTarget.mode}-${cashTarget.register.id}`}
          mode={cashTarget.mode}
          register={cashTarget.register}
          onOpenChange={(open) => { if (!open) setCashTarget(null); }}
          onDone={refresh}
        />
      )}

      {supplierFormTarget && (
        <SupplierPaymentFormDialog
          key={supplierFormTarget.kind === 'assign' ? `assign-${supplierFormTarget.register.id}` : `edit-${supplierFormTarget.payment.id}`}
          storeId={storeId}
          target={supplierFormTarget}
          onOpenChange={(open) => { if (!open) setSupplierFormTarget(null); }}
          onDone={refresh}
        />
      )}

      {paymentToCancel && (
        <CancelSupplierPaymentDialog
          key={paymentToCancel.id}
          payment={paymentToCancel}
          onOpenChange={(open) => { if (!open) setPaymentToCancel(null); }}
          onDone={refresh}
        />
      )}

      {paymentToPay && (
        <PaySupplierPaymentDialog
          key={paymentToPay.id}
          payment={paymentToPay}
          onOpenChange={(open) => { if (!open) setPaymentToPay(null); }}
          onDone={refresh}
        />
      )}

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => { if (!open) setArchiveTarget(null); }}
        title={tCash('archiveDialog.title')}
        description={archiveTarget ? tCash('archiveDialog.description', { name: archiveTarget.name }) : undefined}
        confirmLabel={tCash('archiveDialog.confirm')}
        variant="destructive"
        isPending={isArchiving}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}
