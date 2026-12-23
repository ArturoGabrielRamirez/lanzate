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
import { parseAsInteger, useQueryStates } from 'nuqs';
import { useMemo, useState } from 'react';

import { EmployeesTable } from '@/features/employees/components/employees-table';
import { InviteEmployeeButtonGate } from '@/features/employees/components/invite-employee-button-gate';
import { EMPLOYEE_DEFAULT_PAGE_SIZE } from '@/features/employees/constants';
import type { EmployeeListStatusFilter, EmployeesPageContentProps } from '@/features/employees/types';
import { buildEmployeeListRows, filterEmployeeRows } from '@/features/employees/utils/filter-employee-rows';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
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
  summaries = {},
  banner,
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

  const [pagination, setPagination] = useQueryStates(
    {
      page: parseAsInteger.withDefault(1),
      pageSize: parseAsInteger.withDefault(EMPLOYEE_DEFAULT_PAGE_SIZE),
    },
    { shallow: false },
  );

  // Clamp defensively (not via effect) so a stale page number left over from
  // a bigger result set never renders an empty page.
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pagination.pageSize));
  const currentPage = Math.min(pagination.page, totalPages);
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * pagination.pageSize;
    return filteredRows.slice(start, start + pagination.pageSize);
  }, [filteredRows, currentPage, pagination.pageSize]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPagination({ page: newPage });
  };

  const handlePageSizeChange = (newSize: string) => {
    setPagination({ pageSize: parseInt(newSize, 10), page: 1 });
  };

  const activeFiltersCount = [search.trim() !== '', role !== '', status !== ''].filter(Boolean).length;

  // A filter change narrows the list, so the paginator starts over (page size changes already do)
  const resetPage = () => setPagination({ page: 1 });

  const handleSearchChange = (value: string) => {
    setSearch(value);
    resetPage();
  };

  const handleRoleChange = (value: StoreEmployeeRole | '') => {
    setRole(value);
    resetPage();
  };

  const handleStatusChange = (value: EmployeeListStatusFilter) => {
    setStatus(value);
    resetPage();
  };

  const handleClearFilters = () => {
    resetPage();
    setSearch('');
    setRole('');
    setStatus('');
  };

  const searchField = (
    <div className="flex-1 md:flex-none md:w-55">
      <SearchField
        label={t('searchLabel')}
        placeholder={t('searchPlaceholder')}
        value={search}
        onValueChange={handleSearchChange}
        clearLabel={t('clearSearch')}
      />
    </div>
  );

  const filtersDialog = (
    <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters}>
      <FiltersDialogField label={t('filters.roleLabel')}>
        <OptionSelect
          value={role}
          onChange={(value) => handleRoleChange(value === 'MANAGER' || value === 'EMPLOYEE' ? value : '')}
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
          onChange={(value) => handleStatusChange(STATUS_VALUES.find((option) => option === value) ?? '')}
          options={[
            { value: '', label: t('filters.statusAll') },
            { value: 'active', label: t('filters.statusActive') },
            { value: 'inactive', label: t('filters.statusInactive') },
            { value: 'pending', label: t('filters.statusPending') },
          ]}
        />
      </FiltersDialogField>
    </FiltersDialog>
  );

  return (
    <ListPageLayout
      banner={banner}
      toolbar={
        <ListToolbar
          search={searchField}
          filters={filtersDialog}
          // Filters on the client: no loading state
          activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} />}
          primaryAction={
            <InviteEmployeeButtonGate
              storeId={storeId}
              subdomain={subdomain}
              accountType={accountType}
              currentEmployeeCount={employees.length + invitations.length}
            />
          }
        />
      }
      footer={
        // Employees and invitations are loaded whole by the page, so the paginator slices them here
        <ListFooter
          currentPage={currentPage}
          pageSize={pagination.pageSize}
          totalItems={filteredRows.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={<Users className="h-4 w-4" />} title={t('noActiveEmployees')} />
      ) : filteredRows.length === 0 ? (
        <EmptyState icon={<Search className="h-4 w-4" />} title={t('noResultsFiltered')} />
      ) : (
        <EmployeesTable rows={pageRows} subdomain={subdomain} isOwner={isOwner} currentUserId={currentUserId} summaries={summaries} />
      )}
    </ListPageLayout>
  );
}
