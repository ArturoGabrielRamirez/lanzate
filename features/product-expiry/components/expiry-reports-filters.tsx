'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useOptimistic, useState, useTransition } from 'react';

import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { Button } from '@/features/global/components/button/button';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import {
  EXPIRY_REPORTS_DEFAULT_SORT,
  EXPIRY_REPORTS_FILTER_ALL as ALL,
} from '@/features/product-expiry/constants/defaults';
import { BatchAdjustmentStatus, BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ExpiryReportsFiltersProps } from '@/features/product-expiry/types/expiry-reports-ui.types';

/**
 * Toolbar of /products/expiry/reports (ListToolbar): search box (product name or batch code), the
 * Filters button (type and sort order) and ActiveFiltersBadge, with the status ToggleGroup
 * (`size="field"`, same height as the row) at the right end. nuqs-driven with `shallow: false`, so
 * every change re-renders the list on the server and goes back to page 1; the search is debounced.
 * There is no export button on this page.
 *
 * The status toggle keeps the pending count (the pending ones are what someone comes here for) and,
 * like the list switch of the batches page, is not a filter the badge counts or clears. While the
 * list is scoped to one batch (`batchId`, "Ver historial de este lote" from batch-row-actions.tsx)
 * a "Ver todos los reportes" link button sits next to it; that filter does count. A phone has no
 * room for them in the row: they go under it, at full width.
 */
export function ExpiryReportsFilters({ pendingCount }: ExpiryReportsFiltersProps) {
  const t = useTranslations('store.productExpiry');
  const isMobile = useIsMobile();
  const [isPending, startTransition] = useTransition();

  const [params, setParams] = useQueryStates(
    {
      search: parseAsString.withDefault(''),
      status: parseAsString.withDefault(''),
      type: parseAsString.withDefault(''),
      batchId: parseAsString.withDefault(''),
      sort: parseAsString.withDefault(EXPIRY_REPORTS_DEFAULT_SORT),
      page: parseAsInteger.withDefault(1),
    },
    { shallow: false },
  );

  const [localSearch, setLocalSearch] = useState(params.search);
  const [optimisticStatus, setOptimisticStatus] = useOptimistic(params.status || ALL);
  const [optimisticType, setOptimisticType] = useOptimistic(params.type || ALL);
  const [optimisticSort, setOptimisticSort] = useOptimistic(params.sort);

  // Browser back/forward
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

  const handleStatusChange = (value: string) => {
    startTransition(() => {
      setOptimisticStatus(value);
      void setParams({ status: value === ALL ? '' : value, page: 1 });
    });
  };

  const handleTypeChange = (value: string) => {
    startTransition(() => {
      setOptimisticType(value);
      void setParams({ type: value === ALL ? '' : value, page: 1 });
    });
  };

  const handleSortChange = (value: string) => {
    startTransition(() => {
      setOptimisticSort(value);
      void setParams({ sort: value, page: 1 });
    });
  };

  const handleClearBatchFilter = () => {
    startTransition(() => {
      void setParams({ batchId: '', page: 1 });
    });
  };

  const activeFiltersCount = [
    params.search !== '',
    params.type !== '',
    params.batchId !== '',
    params.sort !== EXPIRY_REPORTS_DEFAULT_SORT,
  ].filter(Boolean).length;

  const handleClearFilters = () => {
    setLocalSearch('');
    startTransition(() => {
      void setParams({ search: '', type: '', batchId: '', sort: EXPIRY_REPORTS_DEFAULT_SORT, page: 1 });
    });
  };

  const clearBatchButton = params.batchId ? (
    <Button type="button" variant="link" size="sm" disabled={isPending} onClick={handleClearBatchFilter}>
      <X className="size-3.5 mr-1" />
      {t('reportsPage.clearBatchFilter')}
    </Button>
  ) : null;

  const statusToggle = (
    <ToggleGroup
      aria-label={t('reportsPage.filterStatusLabel')}
      size="field"
      fullWidth={isMobile ? 'always' : 'none'}
      value={optimisticStatus}
      onValueChange={handleStatusChange}
      options={[
        {
          value: BatchAdjustmentStatus.PENDING,
          label: t('reportsPage.filterStatusPending'),
          count: pendingCount,
        },
        { value: BatchAdjustmentStatus.APPROVED, label: t('reportsPage.filterStatusApproved') },
        { value: BatchAdjustmentStatus.REJECTED, label: t('reportsPage.filterStatusRejected') },
        { value: ALL, label: t('reportsPage.filterStatusAll') },
      ]}
    />
  );

  const toolbar = (
    <ListToolbar
      search={
        <div className="min-w-0 flex-1 md:w-55 md:flex-none">
          <SearchField
            label={t('reportsPage.searchLabel')}
            placeholder={t('reportsPage.searchPlaceholder')}
            value={localSearch}
            onValueChange={setLocalSearch}
            clearLabel={t('reportsPage.searchClearAria')}
            isPending={isPending}
          />
        </div>
      }
      filters={
        <FiltersDialog count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending}>
          <FiltersDialogField label={t('reportsPage.filterTypeLabel')}>
            <OptionSelect
              value={optimisticType}
              onChange={handleTypeChange}
              menuClassName="w-56"
              options={[
                { value: ALL, label: t('reportsPage.filterTypeAll') },
                { value: BatchAdjustmentType.PERDIDA_TOTAL, label: t('report.typePerdidaTotal') },
                { value: BatchAdjustmentType.RECLAMO_PROVEEDOR, label: t('report.typeReclamoProveedor') },
                { value: BatchAdjustmentType.RENOVADO, label: t('report.typeRenovado') },
                { value: BatchAdjustmentType.CARGA_ERRONEA, label: t('report.typeCargaErronea') },
                { value: BatchAdjustmentType.CORRECCION_CANTIDAD, label: t('report.typeCorreccionCantidad') },
              ]}
            />
          </FiltersDialogField>
          <FiltersDialogField label={t('reportsPage.sortLabel')}>
            <OptionSelect
              value={optimisticSort}
              onChange={handleSortChange}
              menuClassName="w-56"
              options={[
                { value: 'createdAt-desc', label: t('reportsPage.sortNewest') },
                { value: 'createdAt-asc', label: t('reportsPage.sortOldest') },
                { value: 'costAmount-desc', label: t('reportsPage.sortHighestLoss'), description: t('reportsPage.sortHighestLossDescription') },
              ]}
            />
          </FiltersDialogField>
        </FiltersDialog>
      }
      activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={handleClearFilters} isPending={isPending} />}
      trailing={
        isMobile ? undefined : (
          <>
            {clearBatchButton}
            {statusToggle}
          </>
        )
      }
    />
  );

  if (!isMobile) return toolbar;

  return (
    <div className="flex flex-col gap-2">
      {toolbar}
      {clearBatchButton}
      {statusToggle}
    </div>
  );
}
