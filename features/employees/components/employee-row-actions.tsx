'use client';

import { useState, useTransition } from 'react';

import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { removeEmployeeAction } from '@/features/employees/actions/remove-employee.action';
import { EditEmployeeDialog } from '@/features/employees/components/edit-employee-dialog';
import type { EmployeeRowActionsProps } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

export function EmployeeRowActions({ employee, subdomain }: EmployeeRowActionsProps) {
  const t = useTranslations();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const employeeName = employee.user.displayName ?? employee.user.username ?? employee.user.email;

  function handleConfirmRemove() {
    startTransition(async () => {
      const result = await removeEmployeeAction(employee.id, subdomain);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success(t('success.employees.removed'));
      }
      setConfirmOpen(false);
    });
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={() => setEditOpen(true)}
          aria-label="Editar empleado"
        >
          <Pencil className="size-3.5" />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
          disabled={isPending}
          aria-label="Remover empleado"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
      <EditEmployeeDialog employee={employee} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="¿Remover empleado?"
        description={`${employeeName} perderá acceso al panel de la tienda.`}
        confirmLabel="Remover"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleConfirmRemove}
      />
    </>
  );
}
