'use client';

/**
 * EditEmployeeDialog Component
 *
 * Dialog form for editing an existing employee's role, permissions, and HR fields.
 * Pre-populated with current employee values.
 * Uses Dialog with responsive="drawer-mobile".
 */


import { yupResolver } from '@hookform/resolvers/yup';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';

import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { editEmployeeAction } from '@/features/employees/actions/edit-employee.action';
import { CASH_PERMISSION_KEYS, PERMISSION_KEYS } from '@/features/employees/constants';
import { editEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { StoreEmployeeRole } from '@/features/employees/types';
import type {
  EditEmployeeDialogProps,
  EditEmployeeFormValues,
  StoreEmployeePermissions,
} from '@/features/employees/types/employee.types';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { Form } from '@/features/global/components/form/Form';
import { InputField } from '@/features/global/components/form/input-field';
import { NumberField } from '@/features/global/components/form/number-field';
import { SelectField } from '@/features/global/components/form/select-field';

const CASH_PERMISSION_KEY_SET = new Set<string>(CASH_PERMISSION_KEYS);

export function EditEmployeeDialog({ employee, subdomain, open, onOpenChange }: EditEmployeeDialogProps) {
  const t = useTranslations();

  const employeeName =
    employee.user.displayName ?? employee.user.username ?? employee.user.email;

  const methods = useForm<EditEmployeeFormValues>({
    // yupResolver with optional fields produces a narrower inferred type than the form values
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: yupResolver(editEmployeeSchema) as any,
    defaultValues: {
      role: employee.role,
      // Built from PERMISSION_KEYS so a permission missing here can never silently reset to false on save
      ...Object.fromEntries(
        PERMISSION_KEYS.map((key) => [key, Boolean(employee[key as keyof typeof employee])]),
      ),
      position: employee.position ?? '',
      department: employee.department ?? '',
      salary: employee.salary ?? 0,
    },
  });
  const { control, setValue } = methods;

  const tEmp = useTranslations('store.employees.editDialog');

  const cashRegistersAvailable = isCashRegistersAvailable(employee.storeId);
  const allPermissionKeys = PERMISSION_KEYS as Array<keyof StoreEmployeePermissions>;
  const visiblePermissionKeys = cashRegistersAvailable
    ? allPermissionKeys
    : allPermissionKeys.filter((key) => !CASH_PERMISSION_KEY_SET.has(key));
  const permissionValues = useWatch({ control, name: visiblePermissionKeys });
  const allChecked = permissionValues.every(Boolean);

  function toggleAll() {
    const next = !allChecked;
    visiblePermissionKeys.forEach((key) => setValue(key, next));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {tEmp('title')}
          </DialogTitle>
          <DialogDescription>
            {tEmp('description', { name: employeeName })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>

          <Form<EditEmployeeFormValues>
            methods={methods}
            className="py-2"
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formAction={(data) => editEmployeeAction(employee.id, subdomain, data as any)}
            successMessage={t('success.employees.updated')}
            onSuccess={() => onOpenChange?.(false)}
            footer="dialog"
            submitAction="save"
            contentButton={tEmp('save')}
            cancelLabel={tEmp('cancel')}
            onCancel={() => onOpenChange?.(false)}
          >
            <SelectField
              name="role"
              label={tEmp('roleLabel')}
              options={[
                { value: StoreEmployeeRole.EMPLOYEE, label: tEmp('roleEmployee') },
                { value: StoreEmployeeRole.MANAGER, label: tEmp('roleManager') },
              ]}
            />

            <fieldset className="space-y-2">
              <div className="flex items-center justify-between">
                <legend className="text-sm font-medium">{tEmp('permissionsLabel')}</legend>
                <Button type="button" variant="link" size="xs" onClick={toggleAll}>
                  {allChecked ? tEmp('clearAll') : tEmp('selectAll')}
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visiblePermissionKeys.map((key) => (
                  <CheckboxField key={key} name={key} label={t(`store.employees.permissions.${key}` as never)} />
                ))}
              </div>
            </fieldset>

            <div className="space-y-3">
              <h4 className="text-sm font-medium">{tEmp('hrDataLabel')}</h4>
              <div className="grid grid-cols-2 gap-3">
                <InputField
                  name="position"
                  label={tEmp('positionLabel')}
                  placeholder={tEmp('positionPlaceholder')}
                />
                <InputField
                  name="department"
                  label={tEmp('departmentLabel')}
                  placeholder={tEmp('departmentPlaceholder')}
                />
              </div>
              <NumberField
                name="salary"
                label={tEmp('salaryLabel')}
                prefix="$"
                min={0}
                step={1}
              />
            </div>
          </Form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
