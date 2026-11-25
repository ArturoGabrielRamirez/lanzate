'use client';

/**
 * EmployeesPageContent Component
 *
 * Client component wrapper for the employees admin page: the filter row (search,
 * Filters button with role and status, ActiveFiltersBadge and the
 * InviteEmployeeButtonGate) and one list with the employees and the pending
 * invitations. Everything filters on the client: no loading state.
 */

import { Search, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeButtonGate } from '@/features/employees/components/invite-employee-button-gate';
import type { EmployeeListStatusFilter, EmployeesPageContentProps } from '@/features/employees/types';
import { buildEmployeeListRows, filterEmployeeRows } from '@/features/employees/utils/filter-employee-rows';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';

import type { StoreEmployeeRole } from '@prisma/client';

const STATUS_VALUES: EmployeeListStatusFilter[] = ['', 'active', 'inactive', 'pending'];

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
  const [role, setRole] = useState<StoreEmployeeRole | ''>('');
  const [status, setStatus] = useState<EmployeeListStatusFilter>('');

  const rows = useMemo(() => buildEmployeeListRows(employees, invitations), [employees, invitations]);
  const filteredRows = useMemo(
    () => filterEmployeeRows(rows, { search, role, status }),
    [rows, search, role, status],
  );

  const activeFiltersCount = [search.trim() !== '', role !== '', status !== ''].filter(Boolean).length;

  const handleClearFilters = () => {
    setSearch('');
    setRole('');
    setStatus('');
  };

  return (
    <div className="flex flex-col gap-4 grow">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-1 items-center gap-2">
          <div className="flex-1 md:flex-none md:w-55">
            <SearchField
              label={t('searchLabel')}
              placeholder={t('searchPlaceholder')}
              value={search}
              onValueChange={setSearch}
              clearLabel={t('clearSearch')}
            />
          </div>
          <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters}>
            <FiltersDialogField label={t('filters.roleLabel')}>
              <OptionSelect
                value={role}
                onChange={(value) => setRole(value === 'MANAGER' || value === 'EMPLOYEE' ? value : '')}
                options={[
                  { value: '', label: t('filters.roleAll') },
                  { value: 'MANAGER', label: t('filters.roleManager') },
                  { value: 'EMPLOYEE', label: t('filters.roleEmployee') },
                ]}
              />
            </FiltersDialogField>
            <FiltersDialogField label={t('filters.statusLabel')}>
              <OptionSelect
                value={status}
                onChange={(value) => setStatus(STATUS_VALUES.find((option) => option === value) ?? '')}
                options={[
                  { value: '', label: t('filters.statusAll') },
                  { value: 'active', label: t('filters.statusActive') },
                  { value: 'inactive', label: t('filters.statusInactive') },
                  { value: 'pending', label: t('filters.statusPending') },
                ]}
              />
            </FiltersDialogField>
          </FiltersDialog>
          {/* Filters on the client: no loading state */}
          <ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} />
        </div>
        <InviteEmployeeButtonGate
          storeId={storeId}
          subdomain={subdomain}
          accountType={accountType}
          currentEmployeeCount={employees.length + invitations.length}
        />
      </div>

      <section className="flex flex-1 flex-col gap-3 grow">
        {rows.length === 0 ? (
          <EmptyState icon={<Users className="h-4 w-4" />} title={t('noActiveEmployees')} />
        ) : filteredRows.length === 0 ? (
          <EmptyState icon={<Search className="h-4 w-4" />} title={t('noResultsFiltered')} />
        ) : (
          <EmployeesTable rows={filteredRows} subdomain={subdomain} isOwner={isOwner} currentUserId={currentUserId} />
        )}
      </section>
    </div>
  );
}
