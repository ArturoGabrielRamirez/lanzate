'use client';

import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';

import { exportCashShiftsCsvAction } from '@/features/cash-registers/actions/export-cash-shifts-csv.action';
import { listCashShiftsAction } from '@/features/cash-registers/actions/list-cash-shifts.action';
import { CashShiftHistoryColumnHeader } from '@/features/cash-registers/components/admin/cash-shift-history-column-header';
import { CashShiftHistoryRow } from '@/features/cash-registers/components/admin/cash-shift-history-row';
import { CashShiftsHistorySkeleton } from '@/features/cash-registers/components/admin/cash-shifts-history-skeleton';
import {
  CASH_SHIFT_HISTORY_PAGE_SIZE,
  CASH_SHIFT_HISTORY_SEARCH_MAX_LENGTH,
} from '@/features/cash-registers/constants/cash-registers.constants';
import type {
  CashShiftHistoryPage,
  CashShiftsHistoryProps,
  ListCashShiftsFilters,
} from '@/features/cash-registers/types/cash-registers.types';
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { ErrorState } from '@/features/global/components/error-state/error-state';
import { ExportCsvButton } from '@/features/global/components/export-csv-button/export-csv-button';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { InputField } from '@/features/global/components/form';
import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';

/** The "all" option of each select filter. */
const ALL = '';

const EMPTY_FILTERS: Required<ListCashShiftsFilters> = {
  search: ALL,
  branchId: ALL,
  registerId: ALL,
  cashierUserId: ALL,
  from: ALL,
  to: ALL,
};

/**
 * Cash Shifts History (stage 13, spec §6.3)
 *
 * The "Historial de turnos" page (`operations/cash-shifts`), for the owner and
 * supervisors: the store's closed shifts, newest close first. A search box
 * (register, branch or cashier name, debounced) and, inside the Filters
 * dialog, branch, register, cashier and closing days (Argentine days), with
 * ActiveFiltersBadge to clear them all. Each row links to the shift detail.
 *
 * Reads with `listCashShiftsAction` on every filter or page change; an answer
 * that arrives after a newer request is dropped, and a failed request (also a
 * rejected one, without network) shows an `ErrorState` with "Reintentar"
 * instead of breaking the screen. The registers to filter by are the active
 * ones of the screen, narrowed to the chosen branch.
 */
export function CashShiftsHistory({ storeId, subdomain, branches, registers, cashiers, banner }: CashShiftsHistoryProps) {
  const t = useTranslations('store.cashRegisters.history');
  const [filters, setFilters] = useState<Required<ListCashShiftsFilters>>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(CASH_SHIFT_HISTORY_PAGE_SIZE);
  const [result, setResult] = useState<CashShiftHistoryPage | null>(null);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isPending, startTransition] = useTransition();
  const requestRef = useRef(0);
  const [localSearch, setLocalSearch] = useState('');
  const tExport = useTranslations('store.cashRegisters.history.export');

  // The search box writes into the filters after a pause, so typing doesn't fire a request per key
  useEffect(() => {
    if (localSearch === filters.search) return;
    const timer = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: localSearch }));
      setPage(1);
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
  }, [localSearch, filters.search]);

  useEffect(() => {
    const requestId = ++requestRef.current;
    startTransition(async () => {
      const response = await listCashShiftsAction({ storeId, ...filters, page, pageSize }).catch(() => null);
      if (requestId !== requestRef.current) return;
      if (!response || response.hasError || !response.payload) {
        setHasError(true);
        return;
      }
      setHasError(false);
      setResult(response.payload);
    });
  }, [storeId, filters, page, pageSize, reloadKey]);

  function updateFilter(patch: Partial<ListCashShiftsFilters>) {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  }

  const branchOptions = [
    { value: ALL, label: t('filters.allBranches') },
    ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
  ];
  const registerOptions = [
    { value: ALL, label: t('filters.allRegisters') },
    ...registers
      .filter((register) => !filters.branchId || register.branchId === filters.branchId)
      .map((register) => ({ value: register.id, label: register.name })),
  ];
  const cashierOptions = [
    { value: ALL, label: t('filters.allCashiers') },
    ...cashiers.map((cashier) => ({ value: cashier.userId, label: cashier.name ?? t('unknownCashier') })),
  ];

  // The Filters button counts what its dialog holds; the badge also counts the search
  const dialogFiltersCount = Object.entries(filters).filter(([key, value]) => key !== 'search' && value !== ALL).length;
  const activeFiltersCount = dialogFiltersCount + (filters.search ? 1 : 0);
  const hasFilters = activeFiltersCount > 0;
  const clearDialogFilters = () => updateFilter({ ...EMPTY_FILTERS, search: filters.search });
  const clearFilters = () => {
    setLocalSearch('');
    updateFilter(EMPTY_FILTERS);
  };
  const isFirstLoad = result === null && !hasError;

  return (
    <ListPageLayout
      banner={banner}
      toolbar={
        <ListToolbar
          search={
            <div className="min-w-0 flex-1 md:w-55 md:flex-none">
              <SearchField
                label={t('search.label')}
                placeholder={t('search.placeholder')}
                value={localSearch}
                onValueChange={(value) => setLocalSearch(value.slice(0, CASH_SHIFT_HISTORY_SEARCH_MAX_LENGTH))}
                clearLabel={t('search.clear')}
                isPending={isPending && localSearch !== ''}
              />
            </div>
          }
          filters={
            <FiltersDialog count={dialogFiltersCount} onClear={clearDialogFilters} isPending={isPending}>
              <FiltersDialogField label={t('filters.branchLabel')}>
                <OptionSelect
                  value={filters.branchId ?? ALL}
                  // A register of another branch would leave the list empty: drop it
                  onChange={(value) => updateFilter({ branchId: value, registerId: ALL })}
                  options={branchOptions}
                />
              </FiltersDialogField>
              <FiltersDialogField label={t('filters.registerLabel')}>
                <OptionSelect value={filters.registerId ?? ALL} onChange={(value) => updateFilter({ registerId: value })} options={registerOptions} />
              </FiltersDialogField>
              <FiltersDialogField label={t('filters.cashierLabel')}>
                <OptionSelect value={filters.cashierUserId ?? ALL} onChange={(value) => updateFilter({ cashierUserId: value })} options={cashierOptions} />
              </FiltersDialogField>
              <FiltersDialogField label={t('filters.from')}>
                <InputField
                  label={t('filters.from')}
                  placeholder=""
                  hideLabel
                  type="date"
                  value={filters.from ?? ALL}
                  max={filters.to || undefined}
                  onChange={(event) => updateFilter({ from: event.currentTarget.value })}
                />
              </FiltersDialogField>
              <FiltersDialogField label={t('filters.to')}>
                <InputField
                  label={t('filters.to')}
                  placeholder=""
                  hideLabel
                  type="date"
                  value={filters.to ?? ALL}
                  min={filters.from || undefined}
                  onChange={(event) => updateFilter({ to: event.currentTarget.value })}
                />
              </FiltersDialogField>
            </FiltersDialog>
          }
          activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={clearFilters} isPending={isPending && result !== null} />}
          trailing={<ExportCsvButton label={tExport('label')} onExport={() => exportCashShiftsCsvAction(storeId, filters)} />}
        />
      }
      footer={
        result && !hasError ? (
          <ListFooter
            currentPage={page}
            pageSize={pageSize}
            totalItems={result.total}
            isPending={isPending}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(Number(size));
              setPage(1);
            }}
          />
        ) : undefined
      }
    >
      {hasError ? (
        <ErrorState title={t('loadError')} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : isFirstLoad ? (
        <CashShiftsHistorySkeleton toolbar={false} pageSize={pageSize} />
      ) : result && result.rows.length === 0 ? (
        <EmptyState icon={<History className="h-4 w-4" />} title={hasFilters ? t('emptyFiltered') : t('empty')} />
      ) : result ? (
        <IndustrialTableShell>
          <CashShiftHistoryColumnHeader />
          <div className="flex flex-col divide-y divide-border" aria-busy={isPending}>
            {result.rows.map((row) => (
              // The wrapper carries the divider: IndustrialTableRow's border-0 would cancel it
              <div key={row.id}>
                <CashShiftHistoryRow row={row} subdomain={subdomain} />
              </div>
            ))}
          </div>
        </IndustrialTableShell>
      ) : null}
    </ListPageLayout>
  );
}
