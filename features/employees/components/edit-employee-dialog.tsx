'use client';

/**
 * EditEmployeeDialog Component
 *
 * Dialog form for editing an existing employee's role, permissions, and HR fields.
 * Pre-populated with current employee values.
 * Uses Dialog with responsive="drawer-mobile".
 */


import { yupResolver } from '@hookform/resolvers/yup';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { editEmployeeAction } from '@/features/employees/actions/edit-employee.action';
import { PERMISSION_KEYS, PERMISSION_LABELS } from '@/features/employees/constants';
import { editEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import { StoreEmployeeRole } from '@/features/employees/types';
import type { EditEmployeeDialogProps } from '@/features/employees/types/employee.types';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { CheckboxField } from '@/features/global/components/form/checkbox-field';
import { InputField } from '@/features/global/components/form/input-field';
import { SelectField } from '@/features/global/components/form/select-field';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

export function EditEmployeeDialog({ employee, subdomain, open, onOpenChange }: EditEmployeeDialogProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  const employeeName =
    employee.user.displayName ?? employee.user.username ?? employee.user.email;

  const methods = useForm({
    // yupResolver with optional fields produces a narrower inferred type; omitting the generic avoids TS2322
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: yupResolver(editEmployeeSchema) as any,
    defaultValues: {
      role: employee.role,
      can_create_orders: employee.can_create_orders,
      can_update_orders: employee.can_update_orders,
      can_create_products: employee.can_create_products,
      can_update_products: employee.can_update_products,
      can_manage_stock: employee.can_manage_stock,
      can_process_refunds: employee.can_process_refunds,
      can_view_reports: employee.can_view_reports,
      can_manage_employees: employee.can_manage_employees,
      can_manage_branches: employee.can_manage_branches,
      can_manage_store: employee.can_manage_store,
      can_manage_promotions: employee.can_manage_promotions,
      position: employee.position ?? '',
      department: employee.department ?? '',
      salary: employee.salary ?? undefined,
    },
  });
  const { handleSubmit, control, setValue } = methods;

  function onSubmit(data: Record<string, unknown>) {
    startTransition(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await editEmployeeAction(employee.id, subdomain, data as any);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
        return;
      }
      toast.success(t('success.employees.updated'));
      onOpenChange?.(false);
    });
  }

  const tEmp = useTranslations('store.employees.editDialog');

  const permissionValues = useWatch({ control, name: PERMISSION_KEYS as unknown as 'can_create_orders'[] });
  const allChecked = permissionValues.every(Boolean);

  function toggleAll() {
    const next = !allChecked;
    PERMISSION_KEYS.forEach((key) => setValue(key as Parameters<typeof setValue>[0], next));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="size-5" />
            {tEmp('title')}
          </DialogTitle>
          <DialogDescription>
            {tEmp('description', { name: employeeName })}
          </DialogDescription>
        </DialogHeader>

        <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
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
                {allChecked ? 'Quitar todos' : 'Seleccionar todos'}
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PERMISSION_KEYS.map((key) => (
                <CheckboxField key={key} name={key} label={PERMISSION_LABELS[key]} />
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
            <InputField
              name="salary"
              type="number"
              inputMode="decimal"
              label={tEmp('salaryLabel')}
              placeholder="0.00"
            />
          </div>

          <DialogFooter>
            <CancelButton
              type="button"
              onClick={() => onOpenChange?.(false)}
              disabled={isPending}
              label={tEmp('cancel')}
            />
            <Button type="submit" disabled={isPending}>
              {isPending ? tEmp('savingPending') : tEmp('save')}
            </Button>
          </DialogFooter>
        </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
