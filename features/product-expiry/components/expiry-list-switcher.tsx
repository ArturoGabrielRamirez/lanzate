'use client';

import { useTranslations } from 'next-intl';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { ExpiryTrackedSection } from '@/features/product-expiry/components/expiry-tracked-section';
import { ExpiryUntrackedPanel } from '@/features/product-expiry/components/expiry-untracked-panel';
import { RecentReportsDialog } from '@/features/product-expiry/components/recent-reports-dialog';
import {
  EXPIRY_LIST_SEARCH_PARAM,
  EXPIRY_LIST_VIEWS,
  EXPIRY_TRACKED_DEFAULT_SORT,
  EXPIRY_TRACKED_SORTS,
  EXPIRY_TRACKED_STATUSES,
} from '@/features/product-expiry/constants';
import type { ExpiryListSwitcherProps, ExpiryListView, ExpiryStatus, ExpiryTrackedSort } from '@/features/product-expiry/types';
import { getTrackedProductBranches } from '@/features/product-expiry/utils/filter-tracked-products';

const LIST_VIEW_VALUES = Object.values(EXPIRY_LIST_VIEWS);

/**
 * Filter row of the batches page and the list it shows: one search box for both
 * lists and a ToggleGroup to switch between products with expiry tracking and
 * products without it. In the tracked view the Filters button narrows the list by
 * lot status and branch (the branch only with more than one) and sorts it; those
 * live in the URL too (`status`, `branch`, `sort`) and are applied on the client.
 *
 * The search goes to the URL (`?q=`) after a debounce. The tracked list filters
 * on the client with the typed text right away (shallow URL write); the
 * untracked list is filtered on the server, so in that view the write re-renders
 * the page (`untrackedList` comes back with the new search).
 */
export function ExpiryListSwitcher({
  trackedProducts,
  storeId,
  subdomain,
  isOwnerOrAdmin,
  canManageStock,
  pendingCount,
  untrackedCount,
  untrackedList,
}: ExpiryListSwitcherProps) {
  const t = useTranslations('store.productExpiry');
  const [isPending, startTransition] = useTransition();
  const [params, setParams] = useQueryStates(
    {
      view: parseAsStringLiteral(LIST_VIEW_VALUES).withDefault(EXPIRY_LIST_VIEWS.TRACKED),
      search: parseAsString.withDefault(''),
      status: parseAsStringLiteral(EXPIRY_TRACKED_STATUSES),
      branch: parseAsString.withDefault(''),
      sort: parseAsStringLiteral(EXPIRY_TRACKED_SORTS).withDefault(EXPIRY_TRACKED_DEFAULT_SORT),
    },
    { urlKeys: { search: EXPIRY_LIST_SEARCH_PARAM }, startTransition },
  );
  // Local copies so the toggle and the box answer at once; the URL write of the untracked view
  // waits for the server render inside the transition
  const [view, setView] = useState<ExpiryListView>(params.view);
  const [search, setSearch] = useState(params.search);
  const isUntracked = view === EXPIRY_LIST_VIEWS.UNTRACKED;
  const branches = getTrackedProductBranches(trackedProducts);
  // A branch from the URL that no lot has any more counts as no filter
  const branchId = branches.some((branch) => branch.id === params.branch) ? params.branch : '';
  const trackedFiltersCount = [params.status !== null, branchId !== '', params.sort !== EXPIRY_TRACKED_DEFAULT_SORT].filter(
    Boolean,
  ).length;
  const activeFiltersCount = (search.trim() ? 1 : 0) + (isUntracked ? 0 : trackedFiltersCount);

  // Browser back/forward
  useEffect(() => {
    setView(params.view);
  }, [params.view]);
  useEffect(() => {
    setSearch(params.search);
  }, [params.search]);

  // Debounced URL write; only the untracked list needs the server
  useEffect(() => {
    if (search === params.search) return;
    const timer = setTimeout(() => {
      void setParams({ search: search || null }, { shallow: !isUntracked });
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function handleViewChange(next: ExpiryListView) {
    setView(next);
    // The pending search goes with the switch, so the untracked list arrives already filtered
    void setParams(
      { view: next === EXPIRY_LIST_VIEWS.TRACKED ? null : next, search: search || null },
      { shallow: next === EXPIRY_LIST_VIEWS.TRACKED },
    );
  }

  function handleClear() {
    setSearch('');
    void setParams({ search: null, status: null, branch: null, sort: null }, { shallow: !isUntracked });
  }

  // The tracked list is already loaded: its filters only rewrite the URL
  // null drops the key from the URL (back to its default)
  function handleTrackedFilterChange(patch: {
    status?: ExpiryStatus | null;
    branch?: string | null;
    sort?: ExpiryTrackedSort | null;
  }) {
    void setParams(patch, { shallow: true });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <div className="flex w-full flex-1 items-center gap-2 md:w-auto">
          <div className="flex-1 md:flex-none md:w-55">
            <SearchField
              label={t('trackedSection.searchLabel')}
              placeholder={t('trackedSection.searchPlaceholder')}
              value={search}
              onValueChange={setSearch}
              clearLabel={t('trackedSection.clearSearch')}
              isPending={isPending}
            />
          </div>
          {!isUntracked && (
            <FiltersDialog count={activeFiltersCount} onClear={handleClear}>
              <FiltersDialogField label={t('filters.statusLabel')}>
                <OptionSelect
                  value={params.status ?? ''}
                  onChange={(value) =>
                    handleTrackedFilterChange({
                      status: EXPIRY_TRACKED_STATUSES.find((status) => status === value) ?? null,
                    })
                  }
                  options={[
                    { value: '', label: t('filters.allStatuses') },
                    { value: 'EXPIRED', label: t('filters.statusExpired') },
                    { value: 'NEAR_EXPIRY', label: t('filters.statusNearExpiry') },
                    { value: 'OK', label: t('filters.statusOk') },
                  ]}
                />
              </FiltersDialogField>
              {branches.length > 1 && (
                <FiltersDialogField label={t('filters.branchLabel')}>
                  <OptionSelect
                    value={branchId}
                    onChange={(value) => handleTrackedFilterChange({ branch: value || null })}
                    options={[
                      { value: '', label: t('filters.allBranches') },
                      ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
                    ]}
                  />
                </FiltersDialogField>
              )}
              <FiltersDialogField label={t('filters.sortLabel')}>
                <OptionSelect
                  value={params.sort}
                  onChange={(value) =>
                    handleTrackedFilterChange({ sort: EXPIRY_TRACKED_SORTS.find((sort) => sort === value) ?? null })
                  }
                  menuClassName="w-56"
                  options={[
                    { value: 'name-asc', label: t('filters.sortNameAsc') },
                    { value: 'name-desc', label: t('filters.sortNameDesc') },
                    { value: 'expiry-asc', label: t('filters.sortExpiryAsc'), description: t('filters.sortExpiryAscDescription') },
                  ]}
                />
              </FiltersDialogField>
            </FiltersDialog>
          )}
          <RecentReportsDialog subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} pendingCount={pendingCount} />
          <ActiveFiltersBadge count={activeFiltersCount} onClear={handleClear} isPending={isPending} />
        </div>

        <ToggleGroup
          aria-label={t('listView.label')}
          size="field"
          fullWidth="mobile"
          value={view}
          onValueChange={handleViewChange}
          options={[
            {
              value: EXPIRY_LIST_VIEWS.TRACKED,
              label: t('listView.tracked'),
              count: trackedProducts.length,
            },
            {
              value: EXPIRY_LIST_VIEWS.UNTRACKED,
              label: t('listView.untracked'),
              count: untrackedCount,
            },
          ]}
        />
      </div>

      {isUntracked ? (
        <ExpiryUntrackedPanel count={untrackedCount}>
          {untrackedList ?? (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              {t('operationsPage.loading')}
            </div>
          )}
        </ExpiryUntrackedPanel>
      ) : (
        <ExpiryTrackedSection
          products={trackedProducts}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
          canManageStock={canManageStock}
          filters={{ search, status: params.status ?? '', branchId, sort: params.sort }}
        />
      )}
    </div>
  );
}
