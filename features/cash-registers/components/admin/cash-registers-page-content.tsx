'use client';

import { Banknote, History, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { archiveCashRegisterAction } from '@/features/cash-registers/actions/archive-cash-register.action';
import { CashRegisterFormDialog } from '@/features/cash-registers/components/admin/cash-register-form-dialog';
import { CashRegisterListColumnHeader } from '@/features/cash-registers/components/admin/cash-register-list-column-header';
import { CashRegisterRow } from '@/features/cash-registers/components/admin/cash-register-row';
import { CashSettingsPanel } from '@/features/cash-registers/components/admin/cash-settings-panel';
import { CashShiftsHistory } from '@/features/cash-registers/components/admin/cash-shifts-history';
import { CloseForeignCashShiftDialog } from '@/features/cash-registers/components/admin/close-foreign-cash-shift-dialog';
import { ConflictShiftsCard } from '@/features/cash-registers/components/admin/conflict-shifts-card';
import { RegisterCashBetweenShiftsDialog } from '@/features/cash-registers/components/admin/register-cash-between-shifts-dialog';
import { StaleShiftsCard } from '@/features/cash-registers/components/admin/stale-shifts-card';
import { CancelSupplierPaymentDialog } from '@/features/cash-registers/components/supplier-payments/cancel-supplier-payment-dialog';
import { PaySupplierPaymentDialog } from '@/features/cash-registers/components/supplier-payments/pay-supplier-payment-dialog';
import { SupplierPaymentFormDialog } from '@/features/cash-registers/components/supplier-payments/supplier-payment-form-dialog';
import { SupplierPaymentsTable } from '@/features/cash-registers/components/supplier-payments/supplier-payments-table';
import {
  CASH_REGISTER_MODE_BADGE_VARIANTS,
  CASH_REGISTERS_SCREEN_TAB_TRIGGER_CLASS,
  CASH_REGISTERS_SCREEN_TABS,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type {
  CashRegisterFormDialogTarget,
  CashShiftPendingSupplierPaymentRow,
  CashRegisterScreenRow,
  CashRegistersPageContentProps,
  RegisterCashBetweenShiftsDialogMode,
  SupplierPaymentFormDialogTarget,
} from '@/features/cash-registers/types/cash-registers.types';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/shadcn/components/ui/tabs';
import { useRouter } from '@/i18n/navigation';

/**
 * The cash-registers screen (spec §6.3, stage 6): the store settings panel
 * (only for the owner or `can_manage_branches`) and, per branch, a table of
 * its registers with their actions.
 *
 * Someone who only supervises sees the registers, "Retirar efectivo" and
 * "Aportar efectivo", and the current mode as a badge instead of the panel.
 * After every change the route is refreshed, so the tables show what the
 * server has.
 *
 * Stage 13, for the owner and supervisors: the card of shifts open for more
 * than 24 h, "Cerrar turno" on a register in use (someone else's shift, with
 * the POS's close dialog) and the "Historial de turnos" tab. Anyone else sees
 * the registers alone, without tabs.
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
  cashiers,
}: CashRegistersPageContentProps) {
  const t = useTranslations();
  const tCash = useTranslations('store.cashRegisters');
  const router = useRouter();
  const [isArchiving, startArchiving] = useTransition();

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

  const registersContent = (
    <div className="flex grow flex-col gap-6">
      {canSupervise && <ConflictShiftsCard shifts={conflictShifts} subdomain={subdomain} onCloseShift={setCloseShiftId} />}
      {canSupervise && <StaleShiftsCard shifts={staleShifts} subdomain={subdomain} onCloseShift={setCloseShiftId} />}

      {canConfigure ? (
        <CashSettingsPanel storeId={storeId} settings={settings} onSaved={refresh} />
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{tCash('settings.modeLabel')}</span>
          <Badge size="sm" variant={CASH_REGISTER_MODE_BADGE_VARIANTS[settings.mode]}>
            {tCash(`modes.${settings.mode}.label`)}
          </Badge>
        </div>
      )}

      {branches.length === 0 ? (
        <EmptyState icon={<Banknote className="h-4 w-4" />} title={tCash('noBranches')} />
      ) : (
        branches.map((branch) => {
          const branchRegisters = registers.filter((register) => register.branchId === branch.id);

          return (
            <section key={branch.id} className="flex flex-col gap-3" aria-label={tCash('branchSectionAria', { name: branch.name })}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="truncate text-sm font-medium">{branch.name}</h2>
                {canConfigure && (
                  <Button
                    size="sm"
                    variant="outline"
                    startIcon={<Plus className="size-3.5" />}
                    onClick={() => setFormTarget({ kind: 'create', branchId: branch.id })}
                  >
                    {tCash('actions.create')}
                  </Button>
                )}
              </div>

              {branchRegisters.length === 0 ? (
                <EmptyState size="compact" icon={<Banknote className="h-4 w-4" />} title={tCash('noRegisters')} />
              ) : (
                <IndustrialTableShell>
                  <CashRegisterListColumnHeader />
                  <div className="flex flex-col divide-y divide-border">
                    {branchRegisters.map((register) => (
                      <CashRegisterRow
                        key={register.id}
                        register={register}
                        mode={settings.mode}
                        canConfigure={canConfigure}
                        canSupervise={canSupervise}
                        onRename={(target) => setFormTarget({ kind: 'rename', register: target })}
                        onArchive={setArchiveTarget}
                        onMoveCash={(target, mode) => setCashTarget({ register: target, mode })}
                        onCloseShift={(target) => setCloseShiftId(target.openShift?.id ?? null)}
                        onAssignSupplierPayment={(target) => setSupplierFormTarget({ kind: 'assign', register: target })}
                        subdomain={subdomain}
                      />
                    ))}
                  </div>
                </IndustrialTableShell>
              )}

              {canSupervise && branchRegisters.some((register) => register.pendingSupplierPayments.length > 0) && (
                <SupplierPaymentsTable
                  registers={branchRegisters}
                  canRecordMovements={canRecordMovements}
                  onEdit={(payment) => setSupplierFormTarget({ kind: 'edit', payment })}
                  onCancel={setPaymentToCancel}
                  onPay={setPaymentToPay}
                />
              )}
            </section>
          );
        })
      )}
    </div>
  );

  return (
    <div className="flex grow flex-col gap-6">
      {canSupervise ? (
        <Tabs defaultValue={CASH_REGISTERS_SCREEN_TABS.REGISTERS} className="flex grow flex-col">
          <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-none border-b bg-transparent p-0">
            <TabsTrigger value={CASH_REGISTERS_SCREEN_TABS.REGISTERS} className={CASH_REGISTERS_SCREEN_TAB_TRIGGER_CLASS}>
              <Banknote className="h-4 w-4 shrink-0" />
              <span>{tCash('tabs.registers')}</span>
            </TabsTrigger>
            <TabsTrigger value={CASH_REGISTERS_SCREEN_TABS.HISTORY} className={CASH_REGISTERS_SCREEN_TAB_TRIGGER_CLASS}>
              <History className="h-4 w-4 shrink-0" />
              <span>{tCash('tabs.history')}</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value={CASH_REGISTERS_SCREEN_TABS.REGISTERS} className="mt-6 flex grow flex-col">
            {registersContent}
          </TabsContent>
          <TabsContent value={CASH_REGISTERS_SCREEN_TABS.HISTORY} className="mt-6">
            <CashShiftsHistory storeId={storeId} subdomain={subdomain} branches={branches} registers={registers} cashiers={cashiers} />
          </TabsContent>
        </Tabs>
      ) : (
        registersContent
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
