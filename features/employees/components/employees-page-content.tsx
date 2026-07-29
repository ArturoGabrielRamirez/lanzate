'use client';

/**
 * EmployeesPageContent Component
 *
 * Client component wrapper for the employees admin page.
 * Manages the InviteEmployeeDialog open state and renders
 * the employees table and pending invitations table.
 */

import { useState } from 'react';

import { UserPlus } from 'lucide-react';

import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeDialog } from '@/features/employees/components/invite-employee-dialog';
import { PendingInvitationsTable } from '@/features/employees/components/pending-invitations-table';
import type {
  StoreEmployeeWithUser,
  StoreInvitationWithInviter,
} from '@/features/employees/types/employee.types';
import { Button } from '@/features/global/components/button/button';

interface EmployeesPageContentProps {
  employees: StoreEmployeeWithUser[];
  invitations: StoreInvitationWithInviter[];
  storeId: string;
  subdomain: string;
}

export function EmployeesPageContent({
  employees,
  invitations,
  storeId,
  subdomain,
}: EmployeesPageContentProps) {
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Empleados</h1>
          <p className="text-sm text-muted-foreground">
            {employees.length} empleado{employees.length !== 1 ? 's' : ''} activo
            {employees.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button
          startIcon={<UserPlus className="size-4" />}
          onClick={() => setInviteOpen(true)}
        >
          Invitar empleado
        </Button>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">Empleados activos</h2>
        <EmployeesTable employees={employees} storeId={storeId} subdomain={subdomain} />
      </section>

      {invitations.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            Invitaciones pendientes
          </h2>
          <PendingInvitationsTable
            invitations={invitations}
            storeId={storeId}
            subdomain={subdomain}
          />
        </section>
      )}

      <InviteEmployeeDialog
        storeId={storeId}
        subdomain={subdomain}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
    </div>
  );
}
