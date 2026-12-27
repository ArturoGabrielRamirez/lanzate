'use client';

import { useTranslations } from 'next-intl';
import { useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar';
import { OptionSelect } from '@/features/global/components/option-select/option-select';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { ExpiryListBodySkeleton } from '@/features/product-expiry/components/expiry-list-body-skeleton';
import { ExpiryTrackedSection } from '@/features/product-expiry/components/expiry-tracked-section';
import { ExpiryUntrackedPanel } from '@/features/product-expiry/components/expiry-untracked-panel';
import { RecentReportsDialog } from '@/features/product-expiry/components/recent-reports-dialog';
import { EXPIRY_LIST_VIEWS, EXPIRY_TRACKED_DEFAULT_SORT, EXPIRY_TRACKED_SORTS, EXPIRY_TRACKED_STATUSES } from '@/features/product-expiry/constants';
import { EXPIRY_LIST_QUERY_PARSERS, EXPIRY_LIST_URL_KEYS } from '@/features/product-expiry/constants/expiry-list-query.constants';
import type { ExpiryListSwitcherProps, ExpiryListView } from '@/features/product-expiry/types';

/** The "all" option of each select filter. */
const ALL = '';

/**
 * The expiry page below its banners: the toolbar (search, the Filters dialog with lot status,
 * branch (only with more than one) and order, the active-filters badge, and at the right end the
 * Con seguimiento / Sin seguimiento toggle and the "Reportes" button with the pending count) and
 * the list that is on.
 *
 * Everything lives in the URL and the server filters, sorts and pages both lists
 * (`parseExpiryListParams`), so every change writes the URL with `shallow: false` and goes back to
 * page 1. The search box answers at once and writes `?q=` after a debounce; it is shared by both
 * lists, so it goes along when switching. Switching to the untracked list drops the tracked
 * filters (they don't apply there). The toggle answers at once too; the untracked list shows its
 * loading state until the server sends it.
 */
export function ExpiryListSwitcher({
  trackedProducts,
  trackedTotal,
  trackedPage,
  pageSize,
  trackedCount,
  branches,
  banner,
  storeId,
  subdomain,
  isOwnerOrAdmin,
  canManageStock,
  pendingCount,
  untrackedCount,
  untrackedList,
}: ExpiryListSwitcherProps) {
  const t = useTranslations('store.productExpiry');
  const isMobile = useIsMobile();
  const [isPending, startTransition] = useTransition();
  // shallow: false makes the server run the filters and the paging again
  const [params, setParams] = useQueryStates(EXPIRY_LIST_QUERY_PARSERS, {
    shallow: false,
    urlKeys: EXPIRY_LIST_URL_KEYS,
    startTransition,
  });
  // Local copies so the toggle and the box answer at once while the server renders
  const [view, setView] = useState<ExpiryListView>(params.view);
  const [search, setSearch] = useState(params.search);
  const isUntracked = view === EXPIRY_LIST_VIEWS.UNTRACKED;

  // A status or branch from the URL that is not an option (any more) counts as no filter
  const status = (EXPIRY_TRACKED_STATUSES as readonly string[]).includes(params.status) ? params.status : ALL;
  const branchId = branches.some((branch) => branch.id === params.branch) ? params.branch : ALL;
  const dialogFiltersCount = [status !== ALL, branchId !== ALL, params.sort !== EXPIRY_TRACKED_DEFAULT_SORT].filter(Boolean).length;
  const activeFiltersCount = (params.search.trim() ? 1 : 0) + (isUntracked ? 0 : dialogFiltersCount);
  const isTrackedFiltered = Boolean(params.search.trim()) || status !== ALL || branchId !== ALL;

  // Browser back/forward, "clear"
  useEffect(() => {
    setView(params.view);
  }, [params.view]);
  useEffect(() => {
    setSearch(params.search);
  }, [params.search]);

  // Debounced search write, back to page 1
  useEffect(() => {
    if (search === params.search) return;
    const timer = setTimeout(() => {
      void setParams({ search: search || null, page: null });
    }, DEBOUNCE_SEARCH);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function handleViewChange(next: ExpiryListView) {
    setView(next);
    // The pending search goes with the switch, the tracked filters and the page don't
    void setParams({
      view: next === EXPIRY_LIST_VIEWS.TRACKED ? null : next,
      search: search || null,
      status: null,
      branch: null,
      sort: null,
      page: null,
    });
  }

  // null drops the key from the URL (back to its default); every change goes back to page 1
  function change(patch: { status?: string | null; branch?: string | null; sort?: (typeof EXPIRY_TRACKED_SORTS)[number] | null }) {
    void setParams({ ...patch, page: null });
  }

  function clearDialogFilters() {
    change({ status: null, branch: null, sort: null });
  }

  function clearAll() {
    setSearch('');
    void setParams({ search: null, status: null, branch: null, sort: null, page: null });
  }

  const listToggle = (
    <ToggleGroup
      aria-label={t('listView.label')}
      size="field"
      fullWidth={isMobile ? 'always' : 'none'}
      value={view}
      onValueChange={handleViewChange}
      options={[
        { value: EXPIRY_LIST_VIEWS.TRACKED, label: t('listView.tracked'), count: trackedCount },
        { value: EXPIRY_LIST_VIEWS.UNTRACKED, label: t('listView.untracked'), count: untrackedCount },
      ]}
    />
  );
  const reportsButton = <RecentReportsDialog subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} pendingCount={pendingCount} />;

  const toolbar = (
    <ListToolbar
      search={
        <div className="min-w-0 flex-1 md:w-55 md:flex-none">
          <SearchField
            label={t('trackedSection.searchLabel')}
            placeholder={t('trackedSection.searchPlaceholder')}
            value={search}
            onValueChange={setSearch}
            clearLabel={t('trackedSection.clearSearch')}
            isPending={isPending}
          />
        </div>
      }
      filters={
        !isUntracked ? (
          <FiltersDialog count={dialogFiltersCount} onClear={clearDialogFilters} isPending={isPending}>
            <FiltersDialogField label={t('filters.statusLabel')}>
              <OptionSelect
                value={status}
                onChange={(value) => change({ status: value || null })}
                options={[
                  { value: ALL, label: t('filters.allStatuses') },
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
                  onChange={(value) => change({ branch: value || null })}
                  options={[
                    { value: ALL, label: t('filters.allBranches') },
                    ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
                  ]}
                />
              </FiltersDialogField>
            )}
            <FiltersDialogField label={t('filters.sortLabel')}>
              <OptionSelect
                value={params.sort}
                onChange={(value) => change({ sort: EXPIRY_TRACKED_SORTS.find((sort) => sort === value) ?? null })}
                menuClassName="w-56"
                options={[
                  { value: 'name-asc', label: t('filters.sortNameAsc') },
                  { value: 'name-desc', label: t('filters.sortNameDesc') },
                  { value: 'expiry-asc', label: t('filters.sortExpiryAsc'), description: t('filters.sortExpiryAscDescription') },
                ]}
              />
            </FiltersDialogField>
          </FiltersDialog>
        ) : undefined
      }
      activeFilters={<ActiveFiltersBadge count={activeFiltersCount} onClear={clearAll} isPending={isPending} />}
      // A phone has no room for the toggle in the row: it goes under it at full width
      trailing={
        isMobile ? (
          reportsButton
        ) : (
          <>
            {reportsButton}
            {listToggle}
          </>
        )
      }
    />
  );

  return (
    <ListPageLayout
      banner={banner}
      toolbar={
        isMobile ? (
          <div className="flex flex-col gap-2">
            {toolbar}
            {listToggle}
          </div>
        ) : (
          toolbar
        )
      }
    >
      {isUntracked ? (
        <ExpiryUntrackedPanel count={untrackedCount}>
          {untrackedList ?? <ExpiryListBodySkeleton withHeader={false} />}
        </ExpiryUntrackedPanel>
      ) : (
        <ExpiryTrackedSection
          products={trackedProducts}
          total={trackedTotal}
          page={trackedPage}
          pageSize={pageSize}
          isFiltered={isTrackedFiltered}
          storeId={storeId}
          subdomain={subdomain}
          isOwnerOrAdmin={isOwnerOrAdmin}
          canManageStock={canManageStock}
        />
      )}
    </ListPageLayout>
  );
}
