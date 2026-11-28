'use client';

import { useTranslations } from 'next-intl';
import { useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { CASH_REGISTER_LIST_QUERY_PARSERS } from '@/features/cash-registers/constants/cash-register-list-query.constants';
import {
  CASH_REGISTER_LIST_DEFAULT_SORT,
  CASH_REGISTER_LIST_PENDING_ONLY,
  CASH_REGISTER_LIST_SORTS,
  CASH_REGISTER_STATUS_ORDER,
} from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegistersFiltersProps } from '@/features/cash-registers/types/cash-registers.types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';

/** The "all" option of each select filter. */
const ALL = '';

/**
 * The toolbar of the cash-registers list: a search box (register, branch or
 * cashier name) and the Filters dialog with branch, status, pending supplier
 * payments (supervisors only) and order, plus ActiveFiltersBadge to clear
 * them all. The values live in the URL and the server filters, sorts and
 * pages (`getCashRegistersScreenData`), so every change writes the URL with
 * `shallow: false` and goes back to page 1.
 */
export function CashRegistersFilters({ branches, canSupervise, trailing, primaryAction }: CashRegistersFiltersProps) {
  const t = useTranslations('store.cashRegisters.list');
  const tStatus = useTranslations('store.cashRegisters.status');
  const [isPending, startTransition] = useTransition();

  // shallow: false makes the server run the filters again
  const [params, setParams] = useQueryStates(CASH_REGISTER_LIST_QUERY_PARSERS, { shallow: false });

  const [localSearch, setLocalSearch] = useState(params.search);

  // Follow the URL (browser back/forward, "clear")
  useEffect(() => {
    setLocalSearch(params.search);
  }, [params.search]);

  // Debounced search write
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localSearch !== params.search) {
        startTransition(() => {
          void setParams({ search: localSearch, page: 1 });
        });
      }
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSearch]);

  const change = (patch: Partial<typeof params>) => {
    startTransition(() => {
      void setParams({ ...patch, page: 1 });
    });
  };

  const clearDialogFilters = () => change({ branchId: ALL, status: ALL, pending: ALL, sort: CASH_REGISTER_LIST_DEFAULT_SORT });
  const clearAll = () => {
    setLocalSearch('');
    change({ search: '', branchId: ALL, status: ALL, pending: ALL, sort: CASH_REGISTER_LIST_DEFAULT_SORT });
  };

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
    params.branchId !== ALL,
    params.status !== ALL,
    canSupervise && params.pending !== ALL,
    params.sort !== CASH_REGISTER_LIST_DEFAULT_SORT,
  ].filter(Boolean).length;
  const activeFiltersCount = dialogFiltersCount + (params.search ? 1 : 0);

  return (
    <ListToolbar
      search={
        <div className="min-w-0 flex-1 md:w-55 md:flex-none">
          <SearchField
            label={t('search.label')}
            placeholder={t('search.placeholder')}
            value={localSearch}
            onValueChange={setLocalSearch}
            clearLabel={t('search.clear')}
            isPending={isPending}
          />
        </div>
      }
      filters={
        <FiltersDialog count={dialogFiltersCount} onClear={clearDialogFilters} isPending={isPending}>
          {branches.length > 1 && (
            <FiltersDialogField label={t('filters.branchLabel')}>
              <OptionSelect value={params.branchId} onChange={(value) => change({ branchId: value })} options={branchOptions} />
            </FiltersDialogField>
          )}
          <FiltersDialogField label={t('filters.statusLabel')}>
            <OptionSelect value={params.status} onChange={(value) => change({ status: value })} options={statusOptions} />
          </FiltersDialogField>
          {canSupervise && (
            <FiltersDialogField label={t('filters.pendingLabel')}>
              <OptionSelect value={params.pending} onChange={(value) => change({ pending: value })} options={pendingOptions} />
            </FiltersDialogField>
          )}
          <FiltersDialogField label={t('filters.sortLabel')}>
            <OptionSelect value={params.sort} onChange={(value) => change({ sort: value })} options={sortOptions} />
          </FiltersDialogField>
        </FiltersDialog>
      }
      activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={clearAll} isPending={isPending} />}
      trailing={trailing}
      primaryAction={primaryAction}
    />
  );
}
