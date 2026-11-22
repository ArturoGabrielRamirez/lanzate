'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useContext, useTransition } from 'react';
import { FormProvider, useForm, useWatch, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';

import { createCashMovementAction } from '@/features/cash-registers/actions/create-cash-movement.action';
import { CashSupplierNameField } from '@/features/cash-registers/components/pos/cash-supplier-name-field';
import {
  RECORDABLE_MOVEMENT_CATEGORIES_BY_TYPE,
  SUPPLIER_MOVEMENT_CATEGORIES,
} from '@/features/cash-registers/constants/cash-registers.constants';
import { LOCAL_CASH_MOVEMENT_ID_PREFIX } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import { PosCashShiftContext } from '@/features/cash-registers/context/pos-cash-shift-context';
import { cashMovementFormSchema } from '@/features/cash-registers/schemas/cash-movement.schema';
import type {
  CashMovementDialogProps,
  CashMovementFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  isBrowserOffline,
  queueOfflineCashShiftOperation,
} from '@/features/cash-registers/utils/queue-offline-cash-shift-operation';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

import type { CashMovementCategory, CashMovementType } from '@prisma/client';

/** The shift is not open anymore: nothing to record on it, the dialog closes. */
const SHIFT_GONE_ERRORS: string[] = [
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_OPEN,
  CASH_REGISTERS_ERROR_MESSAGES.SHIFT_NOT_FOUND,
];

/**
 * Cash Movement Dialog
 *
 * "Ingreso / Egreso" of the open shift from the POS (spec §4.7, §6.1): type,
 * a category of that type (never the closing withdrawal), amount, reason,
 * and the supplier — with suggestions — for the two supplier categories.
 * Mounted only while open. After a blind close's reveal the server marks the
 * movement "registrado al cierre" on its own.
 *
 * Stage 19 (spec §4.16): in the POS, a movement of a device-local shift, or
 * one made without connection (or without an answer), goes to the POS queue
 * with the device time; on a device-local shift it also shows in its list
 * (it cannot be voided until it is uploaded).
 */
export function CashMovementDialog({ storeId, shiftId, initialType, nested = false, onOpenChange, onDone }: CashMovementDialogProps) {
  const t = useTranslations();
  const tDialog = useTranslations('store.cashRegisters.movementDialog');
  const tType = useTranslations('store.cashRegisters.movementTypes');
  const tCategory = useTranslations('store.cashRegisters.categories');
  const [isPending, startTransition] = useTransition();
  // The POS's own shift (null on the cash-registers screen, where nothing queues)
  const pos = useContext(PosCashShiftContext);
  const posShift = pos?.shift && pos.shift.shiftId === shiftId ? pos.shift : null;

  const methods = useForm<CashMovementFormValues>({
    // The schema's output has `amount: number`; the field holds null while empty.
    resolver: yupResolver(cashMovementFormSchema) as unknown as Resolver<CashMovementFormValues>,
    defaultValues: { type: initialType, category: '', amount: null, reason: '', supplierName: '' },
  });
  const { setValue } = methods;

  const type = useWatch({ control: methods.control, name: 'type' });
  const category = useWatch({ control: methods.control, name: 'category' });
  const categories = RECORDABLE_MOVEMENT_CATEGORIES_BY_TYPE[type];
  const asksSupplier = !!category && SUPPLIER_MOVEMENT_CATEGORIES.includes(category as CashMovementCategory);

  function changeType(next: CashMovementType) {
    setValue('type', next);
    // A category of the other type no longer applies
    if (!RECORDABLE_MOVEMENT_CATEGORIES_BY_TYPE[next].includes(category as CashMovementCategory)) {
      setValue('category', '');
    }
  }

  function onSubmit(values: CashMovementFormValues) {
    const supplierName = asksSupplier ? values.supplierName.trim() : undefined;

    /** Without connection: the movement waits in the queue (before the shift's close). */
    const queueMovement = async () => {
      if (!posShift || !pos) return;
      const occurredAt = new Date();
      const queued = await queueOfflineCashShiftOperation({
        kind: 'movement',
        storeId,
        shift: { shiftId: posShift.clientReferenceId ? null : shiftId, clientReferenceId: posShift.clientReferenceId ?? null },
        type: values.type,
        category: values.category as CashMovementCategory,
        amount: values.amount ?? 0,
        reason: values.reason.trim(),
        supplierName,
        occurredAt: occurredAt.toISOString(),
      });
      if (!queued) {
        toast.error(t('store.cashRegisters.offline.queueFailed'));
        return;
      }
      if (posShift.clientReferenceId) {
        pos.setLocalShift?.({
          ...posShift,
          movements: [
            ...posShift.movements,
            {
              id: `${LOCAL_CASH_MOVEMENT_ID_PREFIX}${crypto.randomUUID()}`,
              type: values.type,
              category: values.category as CashMovementCategory,
              amount: values.amount ?? 0,
              reason: values.reason.trim(),
              createdAt: occurredAt,
              createdByUserId: '',
              voidedAt: null,
              supplierName: supplierName ?? null,
            },
          ],
        });
      }
      toast.success(t('store.cashRegisters.offline.movementQueued'));
      onOpenChange(false);
    };

    startTransition(async () => {
      if (posShift && (posShift.clientReferenceId || isBrowserOffline())) {
        await queueMovement();
        return;
      }

      let result: Awaited<ReturnType<typeof createCashMovementAction>>;
      try {
        result = await createCashMovementAction({
          shiftId,
          type: values.type,
          category: values.category,
          amount: values.amount,
          reason: values.reason,
          supplierName,
        });
      } catch {
        // No server answer. Queued only if the browser says it is offline: an
        // online request may have gone through with the server's time, and the
        // queued copy (with the device time) would be recorded a second time.
        // Otherwise the shift reloads, so the cashier sees whether it is there.
        if (posShift && isBrowserOffline()) {
          await queueMovement();
          return;
        }
        toast.error(t(posShift ? 'store.cashRegisters.offline.movementNoAnswer' : 'global.errors.unexpected'));
        if (posShift) onDone();
        return;
      }

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        // The POS is stale (shift closed elsewhere, permission taken away): reload it.
        // Without "Registrar movimientos" the action's store guard answers
        // NO_PERMISSION before the service's FORBIDDEN: both mean the same here
        const shiftGone = SHIFT_GONE_ERRORS.includes(result.message);
        const permissionGone =
          result.message === CASH_REGISTERS_ERROR_MESSAGES.FORBIDDEN || result.message === STORE_ERROR_MESSAGES.NO_PERMISSION;
        if (shiftGone || permissionGone) onDone();
        if (shiftGone) onOpenChange(false);
        return;
      }
      toast.success(translateMessageKey(result.message, t, tDialog('done')));
      onDone();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile" nested={nested}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tDialog('title')}</DialogTitle>
          <DialogDescription>{tDialog('description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              <ToggleGroup<CashMovementType>
                aria-label={tDialog('typeLabel')}
                className="w-full [&>button]:flex-1"
                value={type}
                onValueChange={changeType}
                options={[
                  { value: 'INCOME', label: tType('INCOME') },
                  { value: 'EXPENSE', label: tType('EXPENSE') },
                ]}
              />
              <SelectField
                name="category"
                label={tDialog('categoryLabel')}
                placeholder={tDialog('categoryPlaceholder')}
                options={categories.map((value) => ({ value, label: tCategory(value) }))}
                isRequired
              />
              <NumberField
                name="amount"
                label={tDialog('amountLabel')}
                prefix="$"
                min={0}
                max={ORDER_MAX_TOTAL}
                step={0.01}
                isRequired
              />
              {asksSupplier && (
                <CashSupplierNameField
                  storeId={storeId}
                  name="supplierName"
                  label={tDialog('supplierLabel')}
                  placeholder={tDialog('supplierPlaceholder')}
                />
              )}
              <InputField
                name="reason"
                label={tDialog('reasonLabel')}
                placeholder={tDialog('reasonPlaceholder')}
                as="textarea"
                rows={3}
                maxLength={500}
                isRequired
              />

              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
                <Button type="submit" disabled={isPending} isLoading={isPending}>
                  {tDialog('submit')}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
