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
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { inviteEmployeeAction } from '@/features/employees/actions/invite-employee.action';
import { EMPLOYEE_PERMISSION_DEFAULTS, PERMISSION_LABELS } from '@/features/employees/constants';
import { inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';
import type { InviteEmployeeInput } from '@/features/employees/schemas/employee.schema';
import { StoreEmployeeRole } from '@/features/employees/types';
import type { InviteEmployeeDialogProps } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

type PermissionKey = Exclude<keyof InviteEmployeeInput, 'email' | 'role' | 'position' | 'department' | 'salary'>;
const PERMISSION_KEYS = Object.keys(PERMISSION_LABELS) as Array<PermissionKey>;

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
  const permissionValues = PERMISSION_KEYS.map((k) => watch(k));
  const allChecked = permissionValues.every(Boolean);

  function toggleAll() {
    const next = !allChecked;
    PERMISSION_KEYS.forEach((key) => setValue(key, next as boolean));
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <div className="space-y-1">
            <label htmlFor="invite-email" className="text-sm font-medium">
              {tInvD('emailLabel')}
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
              {tInvD('roleLabel')}
            </label>
            <select
              id="invite-role"
              {...register('role')}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value={StoreEmployeeRole.EMPLOYEE}>{tInvD('roleEmployee')}</option>
              <option value={StoreEmployeeRole.MANAGER}>{tInvD('roleManager')}</option>
            </select>
            {errors.role && (
              <p className="text-xs text-destructive">{errors.role.message}</p>
            )}
          </div>

          <fieldset className="space-y-2">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-medium">{tInvD('permissionsLabel')}</legend>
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
                    {...register(key)}
                    className="rounded border-border"
                  />
                  {PERMISSION_LABELS[key]}
                </label>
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
      </DialogContent>
    </Dialog>
  );
}
