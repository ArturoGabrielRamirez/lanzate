'use client';

/**
 * PendingInvitationsTable Component
 *
 * Displays pending store invitations using DataTable.
 * Row actions: Cancel, Resend.
 */

import { useTranslations } from 'next-intl';

import { InvitationRowActions } from '@/features/employees/components/invitation-row-actions';
import { ROLE_LABELS } from '@/features/employees/constants';
import type { PendingInvitationsTableProps, StoreInvitationWithInviter } from '@/features/employees/types';
import { Badge } from '@/features/global/components/badge/badge';
import { DataTable } from '@/features/global/components/table';
import type { ColumnDef } from '@/features/global/types/data-table';

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function PendingInvitationsTable({ invitations, subdomain }: PendingInvitationsTableProps) {
  const tEmployees = useTranslations('store.employees');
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
      emptyMessage={tEmployees('noPendingInvitations')}
    />
  );
}
