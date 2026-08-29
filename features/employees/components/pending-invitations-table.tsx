'use client';

/**
 * PendingInvitationsTable Component
 *
 * Displays pending store invitations using DataTable.
 * Row actions: Cancel, Resend.
 */

import { useState, useTransition } from 'react';

import { RefreshCw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { cancelInvitationAction } from '@/features/employees/actions/cancel-invitation.action';
import { resendInvitationAction } from '@/features/employees/actions/resend-invitation.action';
import type {
  PendingInvitationsTableProps,
  StoreInvitationWithInviter,
} from '@/features/employees/types/employee.types';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { DataTable } from '@/features/global/components/table';
import type { ColumnDef } from '@/features/global/types/data-table';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

const ROLE_LABELS: Record<string, string> = {
  MANAGER: 'Encargado',
  EMPLOYEE: 'Empleado',
};

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface InvitationRowActionsProps {
  invitation: StoreInvitationWithInviter;
  subdomain: string;
}

function InvitationRowActions({ invitation, subdomain }: InvitationRowActionsProps) {
  const t = useTranslations();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPendingCancel, startCancelTransition] = useTransition();
  const [isPendingResend, startResendTransition] = useTransition();

  function handleConfirmCancel() {
    startCancelTransition(async () => {
      const result = await cancelInvitationAction(invitation.id, subdomain);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success('Invitación cancelada.');
      }
      setConfirmOpen(false);
    });
  }

  function handleResend() {
    startResendTransition(async () => {
      const result = await resendInvitationAction(invitation.id, subdomain);
      if (result.hasError) {
        toast.error(translateMessageKey(result.message, t, t('global.errors.unexpected'), result.messageValues));
      } else {
        toast.success('Invitación reenviada.');
      }
    });
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={handleResend}
          disabled={isPendingResend || isPendingCancel}
          aria-label="Reenviar invitación"
          tooltip="Reenviar"
        >
          <RefreshCw className="size-3.5" />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => setConfirmOpen(true)}
          disabled={isPendingCancel || isPendingResend}
          aria-label="Cancelar invitación"
          tooltip="Cancelar"
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="¿Cancelar invitación?"
        description={`Se cancelará la invitación enviada a ${invitation.email}.`}
        confirmLabel="Cancelar invitación"
        cancelLabel="Mantener"
        variant="destructive"
        isPending={isPendingCancel}
        onConfirm={handleConfirmCancel}
      />
    </>
  );
}

export function PendingInvitationsTable({
  invitations,
  subdomain,
}: PendingInvitationsTableProps) {
  const columns: ColumnDef<StoreInvitationWithInviter>[] = [
    {
      id: 'email',
      header: 'Email',
      accessor: (row) => row.email,
      sortable: true,
    },
    {
      id: 'role',
      header: 'Rol',
      accessor: (row) => row.role,
      cell: (_value, row) => (
        <Badge size="sm" variant="outline">
          {ROLE_LABELS[row.role] ?? row.role}
        </Badge>
      ),
    },
    {
      id: 'sent',
      header: 'Enviada',
      accessor: (row) => row.createdAt.toString(),
      cell: (_value, row) => (
        <span className="text-muted-foreground text-sm">{formatDate(row.createdAt)}</span>
      ),
      sortable: true,
    },
    {
      id: 'expires',
      header: 'Vence',
      accessor: (row) => row.expiresAt.toString(),
      cell: (_value, row) => (
        <span className="text-muted-foreground text-sm">{formatDate(row.expiresAt)}</span>
      ),
      sortable: true,
    },
    {
      id: 'actions',
      header: '',
      accessor: (row) => row.id,
      cell: (_value, row) => <InvitationRowActions invitation={row} subdomain={subdomain} />,
    },
  ];

  return (
    <DataTable<StoreInvitationWithInviter>
      data={invitations}
      columns={columns}
      emptyMessage="No hay invitaciones pendientes."
    />
  );
}
