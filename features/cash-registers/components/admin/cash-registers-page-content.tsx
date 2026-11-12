'use client';

import { Banknote, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { archiveCashRegisterAction } from '@/features/cash-registers/actions/archive-cash-register.action';
import { CashRegisterFormDialog } from '@/features/cash-registers/components/admin/cash-register-form-dialog';
import { CashRegisterListColumnHeader } from '@/features/cash-registers/components/admin/cash-register-list-column-header';
import { CashRegisterRow } from '@/features/cash-registers/components/admin/cash-register-row';
import { CashSettingsPanel } from '@/features/cash-registers/components/admin/cash-settings-panel';
import { RegisterCashBetweenShiftsDialog } from '@/features/cash-registers/components/admin/register-cash-between-shifts-dialog';
import { CASH_REGISTER_MODE_BADGE_VARIANTS } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type {
  CashRegisterFormDialogTarget,
  CashRegisterScreenRow,
  CashRegistersPageContentProps,
  RegisterCashBetweenShiftsDialogMode,
} from '@/features/cash-registers/types/cash-registers.types';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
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
 */
export function CashRegistersPageContent({
  storeId,
  settings,
  branches,
  registers,
  canConfigure,
  canSupervise,
}: CashRegistersPageContentProps) {
  const t = useTranslations();
  const tCash = useTranslations('store.cashRegisters');
  const router = useRouter();
  const [isArchiving, startArchiving] = useTransition();

  const [formTarget, setFormTarget] = useState<CashRegisterFormDialogTarget | null>(null);
  const [cashTarget, setCashTarget] = useState<{ register: CashRegisterScreenRow; mode: RegisterCashBetweenShiftsDialogMode } | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CashRegisterScreenRow | null>(null);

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

  return (
    <div className="flex grow flex-col gap-6">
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
                      />
                    ))}
                  </div>
                </IndustrialTableShell>
              )}
            </section>
          );
        })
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
