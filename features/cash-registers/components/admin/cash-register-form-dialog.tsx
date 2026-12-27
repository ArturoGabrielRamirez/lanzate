'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { createCashRegisterAction } from '@/features/cash-registers/actions/create-cash-register.action';
import { renameCashRegisterAction } from '@/features/cash-registers/actions/rename-cash-register.action';
import { cashRegisterFormSchema } from '@/features/cash-registers/schemas/cash-register.schema';
import type {
  CashRegisterFormDialogProps,
  CashRegisterFormValues,
} from '@/features/cash-registers/types/cash-registers.types';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Form } from '@/features/global/components/form/Form';
import { InputField } from '@/features/global/components/form/input-field';
import { SelectField } from '@/features/global/components/form/select-field';

/**
 * Create or rename a cash register (spec §4.2, `can_manage_branches`).
 *
 * Mounted only while open (the parent keys it by target), so the form always
 * starts from the target's values. The plan limit, the repeated name and the
 * release flag are the server's to decide: their messages come back in the
 * action result and are shown as a toast.
 */
export function CashRegisterFormDialog({ storeId, target, branches, onOpenChange, onDone }: CashRegisterFormDialogProps) {
  const tForm = useTranslations('store.cashRegisters.formDialog');

  const isCreate = target.kind === 'create';

  const methods = useForm<CashRegisterFormValues>({
    resolver: yupResolver(cashRegisterFormSchema),
    defaultValues: {
      branchId: isCreate ? target.branchId : target.register.branchId,
      name: isCreate ? '' : target.register.name,
    },
  });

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

          <Form<CashRegisterFormValues>
            methods={methods}
            className="py-2"
            formAction={(values) =>
              isCreate
                ? createCashRegisterAction({ storeId, branchId: values.branchId, name: values.name })
                : renameCashRegisterAction({ registerId: target.register.id, name: values.name })
            }
            successMessage={tForm(isCreate ? 'created' : 'renamed')}
            onSuccess={() => {
              onDone();
              onOpenChange(false);
            }}
            footer="dialog"
            submitAction={isCreate ? 'create' : 'save'}
            contentButton={tForm(isCreate ? 'createSubmit' : 'renameSubmit')}
            onCancel={() => onOpenChange(false)}
          >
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
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
