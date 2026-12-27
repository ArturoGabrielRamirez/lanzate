'use client';

/**
 * InviteEmployeeDialog Component
 *
 * Dialog form for inviting a new employee to the store.
 * Auto-populates permission checkboxes based on selected role.
 * Uses Dialog with responsive="drawer-mobile" for mobile support.
 */


import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { inviteEmployeeAction } from '@/features/employees/actions/invite-employee.action';
import { CASH_PERMISSION_KEYS, EMPLOYEE_PERMISSION_DEFAULTS, PERMISSION_LABELS } from '@/features/employees/constants';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import type { InviteEmployeeInput } from '@/features/employees/schemas/employee.schema';
import { StoreEmployeeRole } from '@/features/employees/types';
import type { InviteEmployeeDialogProps, PermissionKey } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { Form } from '@/features/global/components/form/Form';
import { InputField } from '@/features/global/components/form/input-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { Text } from '@/features/global/components/typography/text/text';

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

  const methods = useForm<InviteEmployeeInput>({
    resolver: yupResolver(inviteEmployeeSchema),
    defaultValues: {
      email: '',
      role: StoreEmployeeRole.EMPLOYEE,
      ...EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.EMPLOYEE],
    },
  });
  const { watch, setValue } = methods;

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

  const tInvD = useTranslations('store.employees.inviteDialog');

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {tInvD('title')}
          </DialogTitle>
          <DialogDescription>
            {tInvD('description')}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<InviteEmployeeInput>
            methods={methods}
            className="py-2"
            formAction={(data) => inviteEmployeeAction(storeId, subdomain, data)}
            successMessage={t('success.employees.invitationSent')}
            resetOnSuccess
            onSuccess={() => onOpenChange?.(false)}
            footer="dialog"
            submitAction="confirm"
            contentButton={tInvD('send')}
            cancelLabel={tInvD('cancel')}
            onCancel={() => onOpenChange?.(false)}
          >
            <InputField
              name="email"
              type="email"
              inputMode="email"
              label={tInvD('emailLabel')}
              placeholder={tInvD('emailPlaceholder')}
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
                  {allChecked ? tInvD('clearAll') : tInvD('selectAll')}
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visiblePermissionKeys.map((key) => (
                  <CheckboxField key={key} name={key} label={t(`store.employees.permissions.${key}` as never)} />
                ))}
              </div>
              <Text size="caption">
                {tInvD('permissionsHint')}
              </Text>
            </fieldset>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
