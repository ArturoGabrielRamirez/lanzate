'use client';

import { LogOut, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { leaveStoreAction } from '@/features/employees/actions/leave-store.action';
import { removeEmployeeAction } from '@/features/employees/actions/remove-employee.action';
import { EditEmployeeDialog } from '@/features/employees/components/edit-employee-dialog';
import type { EmployeeRowActionsProps } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

export function EmployeeRowActions({ employee, subdomain, isOwner, isSelf }: EmployeeRowActionsProps) {
  const t = useTranslations();
  const tRow = useTranslations('store.employees.rowActions');
  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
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

  function handleConfirmLeave() {
    startTransition(async () => {
      const result = await leaveStoreAction(employee.id, subdomain);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success(t('success.employees.left'));
      }
      setLeaveOpen(false);
    });
  }

  // Non-owner viewing their own card: show "Leave" button only.
  if (isSelf && !isOwner) {
    return (
      <>
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => setLeaveOpen(true)}
          disabled={isPending}
          aria-label={tRow('leaveAria')}
          tooltip={tRow('leaveTooltip')}
        >
          <LogOut className="size-3.5" />
        </Button>
        <ConfirmDialog
          open={leaveOpen}
          onOpenChange={setLeaveOpen}
          title={tRow('leaveDialogTitle')}
          description={tRow('leaveDialogDescription')}
          confirmLabel={tRow('leaveConfirm')}
          variant="destructive"
          isPending={isPending}
          onConfirm={handleConfirmLeave}
        />
      </>
    );
  }

  if (!canActOnEmployee) return null;

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={() => setEditOpen(true)}
          aria-label={tRow('editAria')}
          tooltip={tRow('editTooltip')}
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
          tooltip={tRow('removeTooltip')}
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
