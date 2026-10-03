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
import { useForm, useWatch } from 'react-hook-form';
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
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

export function EditEmployeeDialog({ employee, open, onOpenChange }: EditEmployeeDialogProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  const employeeName =
    employee.user.displayName ?? employee.user.username ?? employee.user.email;

  const subdomain = '';

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
    // yupResolver with optional fields produces a narrower inferred type; omitting the generic avoids TS2322
  } = useForm({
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <div className="space-y-1">
            <label htmlFor="edit-role" className="text-sm font-medium">
              {tEmp('roleLabel')}
            </label>
            <select
              id="edit-role"
              {...register('role')}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value={StoreEmployeeRole.EMPLOYEE}>{tEmp('roleEmployee')}</option>
              <option value={StoreEmployeeRole.MANAGER}>{tEmp('roleManager')}</option>
            </select>
            {errors.role && (
              <p className="text-xs text-destructive">{String(errors.role.message)}</p>
            )}
          </div>

          <fieldset className="space-y-2">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-medium">{tEmp('permissionsLabel')}</legend>
              <button
                type="button"
                onClick={toggleAll}
                className="text-xs text-primary hover:underline"
              >
                {allChecked ? 'Quitar todos' : 'Seleccionar todos'}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PERMISSION_KEYS.map((key) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    {...register(key as any)}
                    className="rounded border-border"
                  />
                  {PERMISSION_LABELS[key]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-3">
            <h4 className="text-sm font-medium">{tEmp('hrDataLabel')}</h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="edit-position" className="text-xs font-medium text-muted-foreground">
                  {tEmp('positionLabel')}
                </label>
                <input
                  id="edit-position"
                  type="text"
                  {...register('position')}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder={tEmp('positionPlaceholder')}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="edit-department"
                  className="text-xs font-medium text-muted-foreground"
                >
                  {tEmp('departmentLabel')}
                </label>
                <input
                  id="edit-department"
                  type="text"
                  {...register('department')}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder={tEmp('departmentPlaceholder')}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-salary" className="text-xs font-medium text-muted-foreground">
                {tEmp('salaryLabel')}
              </label>
              <input
                id="edit-salary"
                type="number"
                {...register('salary', { valueAsNumber: true })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="0.00"
                min="0"
                step="0.01"
              />
            </div>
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
      </DialogContent>
    </Dialog>
  );
}
