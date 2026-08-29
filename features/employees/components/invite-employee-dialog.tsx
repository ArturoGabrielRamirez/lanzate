'use client';

/**
 * InviteEmployeeDialog Component
 *
 * Dialog form for inviting a new employee to the store.
 * Auto-populates permission checkboxes based on selected role.
 * Uses Dialog with responsive="drawer-mobile" for mobile support.
 */

import { useEffect, useTransition } from 'react';

import { yupResolver } from '@hookform/resolvers/yup';
import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { inviteEmployeeAction } from '@/features/employees/actions/invite-employee.action';
import { EMPLOYEE_PERMISSION_DEFAULTS } from '@/features/employees/constants/employee-defaults.constants';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import type { InviteEmployeeDialogProps } from '@/features/employees/types/employee.types';
import type { InviteEmployeeInput } from '@/features/employees/schemas/employee.schema';
import { Button } from '@/features/global/components/button/button';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';

import { StoreEmployeeRole } from '@prisma/client';

const PERMISSION_LABELS: Record<keyof typeof EMPLOYEE_PERMISSION_DEFAULTS['MANAGER'], string> = {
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

const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS) as Array<keyof typeof PERMISSION_LABELS>;

export function InviteEmployeeDialog({
  storeId,
  subdomain,
  open,
  onOpenChange,
  trigger,
}: InviteEmployeeDialogProps) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<InviteEmployeeInput>({
    resolver: yupResolver(inviteEmployeeSchema),
    defaultValues: {
      email: '',
      role: StoreEmployeeRole.EMPLOYEE,
      ...EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.EMPLOYEE],
    },
  });

  const selectedRole = watch('role');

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
      toast.success('Invitación enviada exitosamente.');
      reset();
      onOpenChange?.(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} responsive="drawer-mobile">
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="size-5" />
            Invitar empleado
          </DialogTitle>
          <DialogDescription>
            Enviá una invitación por email. El destinatario podrá aceptarla o rechazarla.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <div className="space-y-1">
            <label htmlFor="invite-email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="invite-email"
              type="email"
              {...register('email')}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="empleado@ejemplo.com"
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="invite-role" className="text-sm font-medium">
              Rol
            </label>
            <select
              id="invite-role"
              {...register('role')}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value={StoreEmployeeRole.EMPLOYEE}>Empleado</option>
              <option value={StoreEmployeeRole.MANAGER}>Encargado</option>
            </select>
            {errors.role && (
              <p className="text-xs text-destructive">{errors.role.message}</p>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Permisos</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PERMISSION_KEYS.map((key) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    {...register(key)}
                    className="rounded border-border"
                  />
                  {PERMISSION_LABELS[key]}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Podés ajustar los permisos en cualquier momento desde la tabla de empleados.
            </p>
          </fieldset>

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
              {isPending ? 'Enviando…' : 'Enviar invitación'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
