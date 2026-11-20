'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useTransition } from 'react';
import { FormProvider, useForm, useWatch, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { updateStoreCashSettingsAction } from '@/features/cash-registers/actions/update-store-cash-settings.action';
import { CASH_REGISTER_MODE_ORDER } from '@/features/cash-registers/constants/cash-registers-table.constants';
import { updateStoreCashSettingsSchema } from '@/features/cash-registers/schemas/store-cash-settings.schema';
import type { CashSettingsFormValues, CashSettingsPanelProps } from '@/features/cash-registers/types/cash-registers.types';
import { Button } from '@/features/global/components/button/button';
import { NumberField } from '@/features/global/components/form/number-field';
import { SwitchField } from '@/features/global/components/form/switch-field';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

import type { CashRegisterMode } from '@prisma/client';

/**
 * The store's cash settings (spec §4.1, §6.3): mode, close tolerance, blind
 * close and the large-expense threshold. Only rendered for the owner or
 * `can_manage_branches`; the action checks it again.
 *
 * An empty threshold means the alert is off (it is sent as `null`). Moving to
 * "Sin cajas" with open shifts is rejected by the server, with its own message.
 */
export function CashSettingsPanel({ storeId, settings, onSaved }: CashSettingsPanelProps) {
  const t = useTranslations();
  const tSettings = useTranslations('store.cashRegisters.settings');
  const tModes = useTranslations('store.cashRegisters.modes');
  const [isPending, startTransition] = useTransition();

  const methods = useForm<CashSettingsFormValues>({
    // The schema's output has `closeTolerance: number`; the field holds null while empty.
    resolver: yupResolver(updateStoreCashSettingsSchema) as unknown as Resolver<CashSettingsFormValues>,
    defaultValues: {
      storeId,
      mode: settings.mode,
      closeTolerance: settings.closeTolerance,
      blindClose: settings.blindClose,
      largeExpenseThreshold: settings.largeExpenseThreshold,
    },
  });
  const { control, handleSubmit, setValue, reset, formState } = methods;
  const mode = useWatch({ control, name: 'mode' });

  // Read by the effect below without making it re-run when the form turns clean
  // (right after a save the `settings` prop is still the old one).
  const isDirtyRef = useRef(formState.isDirty);
  useEffect(() => {
    isDirtyRef.current = formState.isDirty;
  }, [formState.isDirty]);

  // Settings saved by someone else reach this panel through a refresh: take them
  // as the new baseline, unless there are unsaved changes here.
  useEffect(() => {
    if (isDirtyRef.current) return;
    reset({
      storeId,
      mode: settings.mode,
      closeTolerance: settings.closeTolerance,
      blindClose: settings.blindClose,
      largeExpenseThreshold: settings.largeExpenseThreshold,
    });
  }, [reset, storeId, settings.mode, settings.closeTolerance, settings.blindClose, settings.largeExpenseThreshold]);

  function onSubmit(values: CashSettingsFormValues) {
    startTransition(async () => {
      const result = await updateStoreCashSettingsAction({ ...values });
      if (result.hasError || !result.payload) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, t, tSettings('saved')));
      // The saved row becomes the new baseline, so "Guardar" turns off until the next change.
      reset({ storeId, ...result.payload });
      onSaved();
    });
  }

  return (
    <IndustrialTableShell className="p-4">
      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{tSettings('title')}</h2>
            <p className="text-xs text-muted-foreground">{tSettings('description')}</p>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">{tSettings('modeLabel')}</span>
            <ToggleGroup<CashRegisterMode>
              aria-label={tSettings('modeLabel')}
              size="sm"
              className="w-full sm:w-fit [&>button]:flex-1"
              value={mode}
              onValueChange={(next) => setValue('mode', next, { shouldDirty: true })}
              options={CASH_REGISTER_MODE_ORDER.map((value) => ({ value, label: tModes(`${value}.label`) }))}
            />
            <p className="text-xs text-muted-foreground">{tModes(`${mode}.description`)}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <NumberField
              name="closeTolerance"
              label={tSettings('toleranceLabel')}
              description={tSettings('toleranceDescription')}
              prefix="$"
              min={0}
              max={ORDER_MAX_TOTAL}
              step={0.01}
              isRequired
            />
            <NumberField
              name="largeExpenseThreshold"
              label={tSettings('thresholdLabel')}
              description={tSettings('thresholdDescription')}
              placeholder={tSettings('thresholdPlaceholder')}
              prefix="$"
              min={0.01}
              max={ORDER_MAX_TOTAL}
              step={0.01}
            />
          </div>

          <SwitchField
            name="blindClose"
            label={tSettings('blindCloseLabel')}
            description={tSettings('blindCloseDescription')}
          />

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending || !formState.isDirty} isLoading={isPending}>
              {tSettings('save')}
            </Button>
          </div>
        </form>
      </FormProvider>
    </IndustrialTableShell>
  );
}
