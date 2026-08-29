'use client';

/**
 * EditEmployeeDialog Component
 *
 * Dialog form for editing an existing employee's role, permissions, and HR fields.
 * Pre-populated with current employee values.
 * Uses Dialog with responsive="drawer-mobile".
 */

import { useTransition } from 'react';

import { yupResolver } from '@hookform/resolvers/yup';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { editEmployeeAction } from '@/features/employees/actions/edit-employee.action';
import { editEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import type { EditEmployeeDialogProps } from '@/features/employees/types/employee.types';
import { Button } from '@/features/global/components/button/button';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';

import { StoreEmployeeRole } from '@prisma/client';

const PERMISSION_LABELS: Record<string, string> = {
  can_create_orders: 'Crear órdenes',
  can_update_orders: 'Actualizar órdenes',
  can_create_products: 'Crear productos',
  can_update_products: 'Actualizar productos',
  can_manage_stock: 'Gestionar stock',
  can_process_refunds: 'Procesar devoluciones',
  can_view_reports: 'Ver reportes',
  can_manage_employees: 'Gestionar empleados',
  can_manage_branches: 'Gestionar sucursales',
  can_manage_store: 'Administrar tienda',
};

const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS);

export function EditEmployeeDialog({ employee, open, onOpenChange }: EditEmployeeDialogProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  const employeeName =
    employee.user.displayName ?? employee.user.username ?? employee.user.email;

  const subdomain = '';

  const {
    register,
    handleSubmit,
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
      toast.success('Empleado actualizado exitosamente.');
      onOpenChange?.(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="size-5" />
            Editar empleado
          </DialogTitle>
          <DialogDescription>
            Actualizá el rol, permisos y datos de {employeeName}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <div className="space-y-1">
            <label htmlFor="edit-role" className="text-sm font-medium">
              Rol
            </label>
            <select
              id="edit-role"
              {...register('role')}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value={StoreEmployeeRole.EMPLOYEE}>Empleado</option>
              <option value={StoreEmployeeRole.MANAGER}>Encargado (Manager)</option>
            </select>
            {errors.role && (
              <p className="text-xs text-destructive">{String(errors.role.message)}</p>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Permisos</legend>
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
            <h4 className="text-sm font-medium">Datos RRHH (opcionales)</h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="edit-position" className="text-xs font-medium text-muted-foreground">
                  Puesto
                </label>
                <input
                  id="edit-position"
                  type="text"
                  {...register('position')}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Ej: Cajero"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="edit-department"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Departamento
                </label>
                <input
                  id="edit-department"
                  type="text"
                  {...register('department')}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Ej: Ventas"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="edit-salary" className="text-xs font-medium text-muted-foreground">
                Salario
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
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange?.(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
