'use client';

/**
 * EmployeesPageContent Component
 *
 * Client component wrapper for the employees admin page.
 * Manages the InviteEmployeeDialog open state and renders
 * the employees table and pending invitations table.
 */

import { Plus, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';


import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeDialog } from '@/features/employees/components/invite-employee-dialog';
import { PendingInvitationsTable } from '@/features/employees/components/pending-invitations-table';
import type { EmployeesPageContentProps } from '@/features/employees/types';
import { Button } from '@/features/global/components/button/button';
import { InputField } from '@/features/global/components/form';
import { Item } from '@/features/global/components/item/item';

export function EmployeesPageContent({
  employees,
  invitations,
  storeId,
  subdomain,
}: EmployeesPageContentProps) {
  const t = useTranslations('store.employees');
  const [inviteOpen, setInviteOpen] = useState(false);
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
    <div className="flex flex-col gap-6 grow">
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 md:flex-none md:w-55">
          <InputField
            label={t('searchLabel')}
            ariaLabel={t('searchLabel')}
            hideLabel
            placeholder={t('searchPlaceholder')}
            value={search}
            inputMode="search"
            onChange={(e) => setSearch(e.currentTarget.value)}
            className="bg-card! backdrop-blur-xs"
            inputClassName="text-xs md:text-xs"
            startIcon={<Search className="h-4 w-4 text-muted-foreground" />}
            endIcon={
              search ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setSearch('')}
                  className="h-8 w-8 p-0 hover:bg-transparent"
                  aria-label={t('clearSearch')}
                >
                  <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                </Button>
              ) : undefined
            }
          />
        </div>
        <Button
          size="sm"
          className="h-9"
          startIcon={<Plus className="h-4 w-4" />}
          onClick={() => setInviteOpen(true)}
        >
          {t('inviteButton')}
        </Button>
      </div>

      <section className="flex flex-col gap-3">
        {/* <h2 className="mb-3 text-sm font-medium text-muted-foreground">{t('activeSectionTitle')}</h2> */}
        {filteredEmployees.length === 0 && employees.length > 0 ? (
          <Item
            className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all grow justify-center"
            variant="default"
            layout="vertical"
            icon={<Search className="h-4 w-4" />}
            label={t('noResultsFiltered')}
            iconVariant="primary"
            size="lg"
          />
        ) : (
          <EmployeesTable employees={filteredEmployees} storeId={storeId} subdomain={subdomain} />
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

      <InviteEmployeeDialog
        storeId={storeId}
        subdomain={subdomain}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
    </div>
  );
}
