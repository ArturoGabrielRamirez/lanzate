'use client';

/**
 * EmployeesTable Component
 *
 * Displays active store employees using DataTable.
 * Row actions: Edit (opens EditEmployeeDialog), Remove (soft delete).
 */

import { useState, useTransition } from 'react';

import { Pencil, Trash2, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { removeEmployeeAction } from '@/features/employees/actions/remove-employee.action';
import { EditEmployeeDialog } from '@/features/employees/components/edit-employee-dialog';
import type { EmployeesTableProps, StoreEmployeeWithUser } from '@/features/employees/types/employee.types';
import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import { DataTable } from '@/features/global/components/table';
import type { ColumnDef } from '@/features/global/types/data-table';
import { translateMessageKey } from '@/features/global/utils/translate-message-key';

const ROLE_BADGE_CLASSES: Record<string, string> = {
  MANAGER: 'bg-violet-100 text-violet-700 border-violet-200',
  EMPLOYEE: 'bg-teal-100 text-teal-700 border-teal-200',
};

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

interface EmployeeRowActionsProps {
  employee: StoreEmployeeWithUser;
  subdomain: string;
}

function EmployeeRowActions({ employee, subdomain }: EmployeeRowActionsProps) {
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
        toast.success('Empleado removido exitosamente.');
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
      <EditEmployeeDialog
        employee={employee}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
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

export function EmployeesTable({ employees, storeId: _, subdomain }: EmployeesTableProps) {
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
        <Badge
          className={ROLE_BADGE_CLASSES[row.role]}
          size="sm"
        >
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
      cell: (_value, row) => (
        <EmployeeRowActions employee={row} subdomain={subdomain} />
      ),
    },
  ];

  return (
    <DataTable<StoreEmployeeWithUser>
      data={employees}
      columns={columns}
      emptyMessage="No hay empleados activos en esta tienda."
    />
  );
}
