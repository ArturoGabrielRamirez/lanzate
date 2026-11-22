'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { createCashRegisterAction } from '@/features/cash-registers/actions/create-cash-register.action';
import { renameCashRegisterAction } from '@/features/cash-registers/actions/rename-cash-register.action';
import { cashRegisterFormSchema } from '@/features/cash-registers/schemas/cash-register.schema';
import type {
  CashRegisterFormDialogProps,
  CashRegisterFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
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
import { SelectField } from '@/features/global/components/form/select-field';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

/**
 * Create or rename a cash register (spec §4.2, `can_manage_branches`).
 *
 * Mounted only while open (the parent keys it by target), so the form always
 * starts from the target's values. The plan limit, the repeated name and the
 * release flag are the server's to decide: their messages come back in the
 * action result and are shown as a toast.
 */
export function CashRegisterFormDialog({ storeId, target, branches, onOpenChange, onDone }: CashRegisterFormDialogProps) {
  const t = useTranslations();
  const tForm = useTranslations('store.cashRegisters.formDialog');
  const [isPending, startTransition] = useTransition();

  const isCreate = target.kind === 'create';

  const methods = useForm<CashRegisterFormValues>({
    resolver: yupResolver(cashRegisterFormSchema),
    defaultValues: {
      branchId: isCreate ? target.branchId : target.register.branchId,
      name: isCreate ? '' : target.register.name,
    },
  });

  function onSubmit(values: CashRegisterFormValues) {
    startTransition(async () => {
      const result = isCreate
        ? await createCashRegisterAction({ storeId, branchId: values.branchId, name: values.name })
        : await renameCashRegisterAction({ registerId: target.register.id, name: values.name });

      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(translateMessageKey(result.message, t, tForm(isCreate ? 'created' : 'renamed')));
      onDone();
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{tForm(isCreate ? 'createTitle' : 'renameTitle')}</DialogTitle>
          <DialogDescription>
            {isCreate ? tForm('createDescription') : tForm('renameDescription', { name: target.register.name })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-4 py-2">
              {isCreate && branches.length > 1 && (
                <SelectField
                  name="branchId"
                  label={tForm('branchLabel')}
                  options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
                  isRequired
                />
              )}
              <InputField
                name="name"
                label={tForm('nameLabel')}
                placeholder={tForm('namePlaceholder')}
                maxLength={60}
                isRequired
                autoFocus
              />

              <DialogFooter>
                <CancelButton type="button" onClick={() => onOpenChange(false)} disabled={isPending} />
                <Button type="submit" disabled={isPending} isLoading={isPending}>
                  {tForm(isCreate ? 'createSubmit' : 'renameSubmit')}
                </Button>
              </DialogFooter>
            </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
