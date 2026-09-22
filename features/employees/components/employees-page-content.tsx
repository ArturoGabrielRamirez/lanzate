'use client';

/**
 * EmployeesPageContent Component
 *
 * Client component wrapper for the employees admin page.
 * Renders the InviteEmployeeButtonGate (which includes access control based on
 * account limits), plus the employees table and pending invitations table.
 */

import { useTranslations } from 'next-intl';

import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeButtonGate } from '@/features/employees/components/invite-employee-button-gate';
import { PendingInvitationsTable } from '@/features/employees/components/pending-invitations-table';
import type { EmployeesPageContentProps } from '@/features/employees/types';

export function EmployeesPageContent({
  employees,
  invitations,
  storeId,
  subdomain,
  accountType,
}: EmployeesPageContentProps) {
  const t = useTranslations('store.employees');

  const currentEmployeeCount = employees.length + invitations.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{t('pageTitle')}</h1>
          <p className="text-sm text-muted-foreground">
            {t('activeCount', { count: employees.length })}
          </p>
        </div>
        <InviteEmployeeButtonGate
          currentEmployeeCount={currentEmployeeCount}
          accountType={accountType}
          storeId={storeId}
          subdomain={subdomain}
        />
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
    </div>
  );
}
