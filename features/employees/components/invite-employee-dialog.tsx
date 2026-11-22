'use client';

/**
 * InviteEmployeeDialog Component
 *
 * Dialog form for inviting a new employee to the store.
 * Auto-populates permission checkboxes based on selected role.
 * Uses Dialog with responsive="drawer-mobile" for mobile support.
 */


import { yupResolver } from '@hookform/resolvers/yup';
import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useTransition } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { inviteEmployeeAction } from '@/features/employees/actions/invite-employee.action';
import { CASH_PERMISSION_KEYS, EMPLOYEE_PERMISSION_DEFAULTS, PERMISSION_LABELS } from '@/features/employees/constants';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import type { InviteEmployeeInput } from '@/features/employees/schemas/employee.schema';
import { StoreEmployeeRole } from '@/features/employees/types';
import type { InviteEmployeeDialogProps } from '@/features/employees/types';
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
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { InputField } from '@/features/global/components/form/input-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

type PermissionKey = Exclude<keyof InviteEmployeeInput, 'email' | 'role' | 'position' | 'department' | 'salary'>;
const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS) as Array<PermissionKey>;
const CASH_PERMISSION_KEY_SET = new Set<string>(CASH_PERMISSION_KEYS);

export function InviteEmployeeDialog({
  storeId,
  subdomain,
  open,
  onOpenChange,
  trigger,
}: InviteEmployeeDialogProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  const methods = useForm<InviteEmployeeInput>({
    resolver: yupResolver(inviteEmployeeSchema),
    defaultValues: {
      email: '',
      role: StoreEmployeeRole.EMPLOYEE,
      ...EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.EMPLOYEE],
    },
  });
  const { handleSubmit, watch, setValue, reset } = methods;

  const cashRegistersAvailable = isCashRegistersAvailable(storeId);
  const visiblePermissionKeys = cashRegistersAvailable
    ? PERMISSION_KEYS
    : PERMISSION_KEYS.filter((key) => !CASH_PERMISSION_KEY_SET.has(key));

  const selectedRole = watch('role');
  const permissionValues = visiblePermissionKeys.map((k) => watch(k));
  const allChecked = permissionValues.every(Boolean);

  function toggleAll() {
    const next = !allChecked;
    visiblePermissionKeys.forEach((key) => setValue(key, next as boolean));
  }

  useEffect(() => {
    if (selectedRole && EMPLOYEE_PERMISSION_DEFAULTS[selectedRole]) {
      const defaults = EMPLOYEE_PERMISSION_DEFAULTS[selectedRole];
      PERMISSION_KEYS.forEach((key) => {
        setValue(key, defaults[key]);
      });
    }
  }, [selectedRole, setValue]);

  function onSubmit(data: InviteEmployeeInput) {
    startTransition(async () => {
      const result = await inviteEmployeeAction(storeId, subdomain, data);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(t('success.employees.invitationSent'));
      reset();
      onOpenChange?.(false);
    });
  }

  const tInvD = useTranslations('store.employees.inviteDialog');

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5" />
            {tInvD('title')}
          </DialogTitle>
          <DialogDescription>
            {tInvD('description')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <FormProvider {...methods}>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
            <InputField
              name="email"
              type="email"
              inputMode="email"
              label={tInvD('emailLabel')}
              placeholder="empleado@ejemplo.com"
            />

            <SelectField
              name="role"
              label={tInvD('roleLabel')}
              options={[
                { value: StoreEmployeeRole.EMPLOYEE, label: tInvD('roleEmployee') },
                { value: StoreEmployeeRole.MANAGER, label: tInvD('roleManager') },
              ]}
            />

            <fieldset className="space-y-2">
              <div className="flex items-center justify-between">
                <legend className="text-sm font-medium">{tInvD('permissionsLabel')}</legend>
                <Button type="button" variant="link" size="xs" onClick={toggleAll}>
                  {allChecked ? 'Quitar todos' : 'Seleccionar todos'}
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visiblePermissionKeys.map((key) => (
                  <CheckboxField key={key} name={key} label={PERMISSION_LABELS[key]} />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {tInvD('permissionsHint')}
              </p>
            </fieldset>

            <DialogFooter>
              <CancelButton
                type="button"
                onClick={() => onOpenChange?.(false)}
                disabled={isPending}
                label={tInvD('cancel')}
              />
              <Button type="submit" disabled={isPending}>
                {isPending ? tInvD('sendingPending') : tInvD('send')}
              </Button>
            </DialogFooter>
          </form>
          </FormProvider>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
