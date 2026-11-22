'use client';

import { useTranslations } from 'next-intl';

import {
  CASH_REGISTER_LIST_DEFAULT_SORT,
  CASH_REGISTER_LIST_PENDING_ONLY,
  CASH_REGISTER_LIST_SORTS,
  CASH_REGISTER_STATUS_ORDER,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegistersFiltersProps } from '@/features/cash-registers/types/cash-registers.types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';

/** The "all" option of each select filter. */
const ALL = '';

/**
 * The filter row of the cash-registers list: a search box (register, branch
 * or cashier name) and the Filters dialog with branch, status, pending
 * supplier payments (supervisors only) and order, plus ActiveFiltersBadge to
 * clear them all. The values live in the URL (the parent owns them); the
 * list is filtered on the client, so nothing waits for the server.
 */
export function CashRegistersFilters({ filters, onChange, onClear, branches, canSupervise, trailing }: CashRegistersFiltersProps) {
  const t = useTranslations('store.cashRegisters.list');
  const tStatus = useTranslations('store.cashRegisters.status');

  const branchOptions = [
    { value: ALL, label: t('filters.allBranches') },
    ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
  ];
  const statusOptions = [
    { value: ALL, label: t('filters.allStatuses') },
    ...CASH_REGISTER_STATUS_ORDER.map((status) => ({ value: status, label: tStatus(status) })),
  ];
  const pendingOptions = [
    { value: ALL, label: t('filters.pendingAll') },
    { value: CASH_REGISTER_LIST_PENDING_ONLY, label: t('filters.pendingOnly') },
  ];
  const sortOptions = [
    { value: CASH_REGISTER_LIST_SORTS.CREATED, label: t('sort.created') },
    { value: CASH_REGISTER_LIST_SORTS.NAME, label: t('sort.name') },
    { value: CASH_REGISTER_LIST_SORTS.OPEN_LONGEST, label: t('sort.openLongest') },
  ];

  const dialogFiltersCount = [
    filters.branchId !== ALL,
    filters.status !== ALL,
    canSupervise && filters.pending !== ALL,
    filters.sort !== CASH_REGISTER_LIST_DEFAULT_SORT,
  ].filter(Boolean).length;
  const activeFiltersCount = dialogFiltersCount + (filters.search ? 1 : 0);

  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1 md:w-55 md:flex-none">
        <SearchField
          label={t('search.label')}
          placeholder={t('search.placeholder')}
          value={filters.search}
          onValueChange={(value) => onChange({ search: value })}
          clearLabel={t('search.clear')}
        />
      </div>
      <FiltersDialog
        count={dialogFiltersCount}
        onClear={() => onChange({ branchId: ALL, status: ALL, pending: ALL, sort: CASH_REGISTER_LIST_DEFAULT_SORT })}
      >
        {branches.length > 1 && (
          <FiltersDialogField label={t('filters.branchLabel')}>
            <OptionSelect value={filters.branchId} onChange={(value) => onChange({ branchId: value })} options={branchOptions} />
          </FiltersDialogField>
        )}
        <FiltersDialogField label={t('filters.statusLabel')}>
          <OptionSelect value={filters.status} onChange={(value) => onChange({ status: value })} options={statusOptions} />
        </FiltersDialogField>
        {canSupervise && (
          <FiltersDialogField label={t('filters.pendingLabel')}>
            <OptionSelect value={filters.pending} onChange={(value) => onChange({ pending: value })} options={pendingOptions} />
          </FiltersDialogField>
        )}
        <FiltersDialogField label={t('filters.sortLabel')}>
          <OptionSelect value={filters.sort} onChange={(value) => onChange({ sort: value })} options={sortOptions} />
        </FiltersDialogField>
      </FiltersDialog>
      <ActiveFiltersBadge count={activeFiltersCount} onClear={onClear} />
      {trailing && <div className="ml-auto flex shrink-0 items-center gap-2">{trailing}</div>}
    </div>
  );
}
