'use client';

/**
 * EmployeesPageContent Component
 *
 * Client component wrapper for the employees admin page.
 * Manages the InviteEmployeeDialog open state and renders
 * the employees table and pending invitations table.
 */

import { UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';


import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeDialog } from '@/features/employees/components/invite-employee-dialog';
import { PendingInvitationsTable } from '@/features/employees/components/pending-invitations-table';
import type { EmployeesPageContentProps } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';

export function EmployeesPageContent({
  employees,
  invitations,
  storeId,
  subdomain,
}: EmployeesPageContentProps) {
  const t = useTranslations('store.employees');
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{t('pageTitle')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('activeCount', { count: employees.length })}
          </p>
        </div>
        <Button
          startIcon={<UserPlus className="size-4" />}
          onClick={() => setInviteOpen(true)}
        >
          {t('inviteButton')}
        </Button>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t('activeSectionTitle')}</h2>
        <EmployeesTable employees={employees} storeId={storeId} subdomain={subdomain} />
      </section>

      {invitations.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            {t('pendingSectionTitle')}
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
