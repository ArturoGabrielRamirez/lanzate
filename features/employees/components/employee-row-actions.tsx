'use client';


import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { removeEmployeeAction } from '@/features/employees/actions/remove-employee.action';
import { EditEmployeeDialog } from '@/features/employees/components/edit-employee-dialog';
import type { EmployeeRowActionsProps } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

export function EmployeeRowActions({ employee, subdomain, isOwner }: EmployeeRowActionsProps) {
  const t = useTranslations();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const employeeName = employee.user.displayName ?? employee.user.username ?? employee.user.email;
  const canActOnEmployee = isOwner || employee.role !== 'MANAGER';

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

  const tRow = useTranslations('store.employees.rowActions');

  if (!canActOnEmployee) return null;

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={() => setEditOpen(true)}
          aria-label={tRow('editAria')}
        >
          <Pencil className="size-3.5" />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
          disabled={isPending}
          aria-label={tRow('removeAria')}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
      <EditEmployeeDialog employee={employee} subdomain={subdomain} open={editOpen} onOpenChange={setEditOpen} />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={tRow('removeDialogTitle')}
        description={tRow('removeDialogDescription', { name: employeeName })}
        confirmLabel={tRow('removeConfirm')}
        variant="destructive"
        isPending={isPending}
        onConfirm={handleConfirmRemove}
      />
    </>
  );
}
