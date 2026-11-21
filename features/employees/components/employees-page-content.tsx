'use client';

/**
 * EmployeesPageContent Component
 *
 * Client component wrapper for the employees admin page.
 * Renders the InviteEmployeeButtonGate (which includes access control based on
 * account limits), plus the employees table and pending invitations table.
 */

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';


import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeButtonGate } from '@/features/employees/components/invite-employee-button-gate';
import { PendingInvitationsTable } from '@/features/employees/components/pending-invitations-table';
import type { EmployeesPageContentProps } from '@/features/employees/types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { SearchField } from '@/features/global/components/search-field/search-field';

export function EmployeesPageContent({
  employees,
  invitations,
  storeId,
  subdomain,
  accountType,
  isOwner,
  currentUserId,
}: EmployeesPageContentProps) {
  const t = useTranslations('store.employees');
  const [search, setSearch] = useState('');

  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((employee) => {
      const name = employee.user.displayName ?? employee.user.username ?? '';
      return (
        name.toLowerCase().includes(query) ||
        employee.user.email.toLowerCase().includes(query)
      );
    });
  }, [employees, search]);

  return (
    <div className="flex flex-col gap-4 grow">
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 md:flex-none md:w-55">
          <SearchField
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            value={search}
            onValueChange={setSearch}
            clearLabel={t('clearSearch')}
          />
        </div>
        {/* Filters on the client (same trim as filteredEmployees): no loading state */}
        <ActiveFiltersBadge count={search.trim() ? 1 : 0} onClear={() => setSearch('')} />
        <InviteEmployeeButtonGate
          storeId={storeId}
          subdomain={subdomain}
          accountType={accountType}
          currentEmployeeCount={employees.length + invitations.length}
          className="h-9 rounded-[4px]"
        />
      </div>

      <section className="flex flex-1 flex-col gap-3 grow">
        {/* <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t('activeSectionTitle')}</h2> */}
        {filteredEmployees.length === 0 && employees.length > 0 ? (
          <EmptyState icon={<Search className="h-4 w-4" />} title={t('noResultsFiltered')} />
        ) : (
          <EmployeesTable employees={filteredEmployees} storeId={storeId} subdomain={subdomain} isOwner={isOwner} currentUserId={currentUserId} />
        )}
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
