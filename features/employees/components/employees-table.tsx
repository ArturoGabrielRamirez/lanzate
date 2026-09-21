'use client';

/**
 * EmployeesTable Component
 *
 * Displays active store employees using DataTable.
 * Row actions: Edit (opens EditEmployeeDialog), Remove (soft delete).
 */

import { User } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { EmployeeRowActions } from '@/features/employees/components/employee-row-actions';
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from '@/features/employees/constants';
import type { EmployeesTableProps, StoreEmployeeWithUser } from '@/features/employees/types';
import { Avatar } from '@/features/global/components/avatar/avatar';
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

export function EmployeesTable({ employees, storeId: _, subdomain }: EmployeesTableProps) {
  const tEmployees = useTranslations('store.employees');
  const columns: ColumnDef<StoreEmployeeWithUser>[] = [
    {
      id: 'avatar',
      header: '',
      accessor: (row) => row.user.avatarUrl,
      cell: (_value, row) => (
        <Avatar
          size="sm"
          src={row.user.avatarUrl ?? undefined}
          alt={row.user.displayName ?? row.user.email}
          shape="circle"
        >
          <User className="size-4 text-muted-foreground" />
        </Avatar>
      ),
    },
    {
      id: 'name',
      header: 'Nombre',
      accessor: (row) => row.user.displayName ?? row.user.username,
      sortable: true,
    },
    {
      id: 'email',
      header: 'Email',
      accessor: (row) => row.user.email,
      sortable: true,
    },
    {
      id: 'role',
      header: 'Rol',
      accessor: (row) => row.role,
      cell: (_value, row) => (
        <Badge className={ROLE_BADGE_CLASSES[row.role]} size="sm">
          {ROLE_LABELS[row.role] ?? row.role}
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Estado',
      accessor: (row) => String(row.is_active),
      cell: (_value, row) => (
        <Badge
          size="sm"
          className={
            row.is_active
              ? 'bg-green-100 text-green-700 border-green-200'
              : 'bg-red-100 text-red-700 border-red-200'
          }
        >
          {row.is_active ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      id: 'hired_at',
      header: 'Fecha de ingreso',
      accessor: (row) => row.hired_at.toString(),
      cell: (_value, row) => (
        <span className="text-muted-foreground text-sm">{formatDate(row.hired_at)}</span>
      ),
      sortable: true,
    },
    {
      id: 'position',
      header: 'Puesto',
      accessor: (row) => row.position ?? '—',
    },
    {
      id: 'department',
      header: 'Departamento',
      accessor: (row) => row.department ?? '—',
    },
    {
      id: 'actions',
      header: '',
      accessor: (row) => row.id,
      cell: (_value, row) => <EmployeeRowActions employee={row} subdomain={subdomain} />,
    },
  ];

  return (
    <DataTable<StoreEmployeeWithUser>
      data={employees}
      columns={columns}
      emptyMessage={tEmployees('noActiveEmployees')}
    />
  );
}
