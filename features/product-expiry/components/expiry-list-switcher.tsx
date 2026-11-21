'use client';

import { useTranslations } from 'next-intl';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useEffect, useState, useTransition } from 'react';

import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge';
import { SearchField } from '@/features/global/components/search-field/search-field';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { ExpiryTrackedSection } from '@/features/product-expiry/components/expiry-tracked-section';
import { ExpiryUntrackedPanel } from '@/features/product-expiry/components/expiry-untracked-panel';
import { RecentReportsDialog } from '@/features/product-expiry/components/recent-reports-dialog';
import { EXPIRY_LIST_SEARCH_PARAM, EXPIRY_LIST_VIEWS } from '@/features/product-expiry/constants';
import type { ExpiryListSwitcherProps, ExpiryListView } from '@/features/product-expiry/types';

const LIST_VIEW_VALUES = Object.values(EXPIRY_LIST_VIEWS);

/**
 * Filter row of the batches page and the list it shows: one search box for both
 * lists and a ToggleGroup to switch between products with expiry tracking and
 * products without it.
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
    },
    { urlKeys: { search: EXPIRY_LIST_SEARCH_PARAM }, startTransition },
  );
  // Local copies so the toggle and the box answer at once; the URL write of the untracked view
  // waits for the server render inside the transition
  const [view, setView] = useState<ExpiryListView>(params.view);
  const [search, setSearch] = useState(params.search);
  const isUntracked = view === EXPIRY_LIST_VIEWS.UNTRACKED;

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
    void setParams({ search: null }, { shallow: !isUntracked });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="w-full md:w-55">
            <SearchField
              label={t('trackedSection.searchLabel')}
              placeholder={t('trackedSection.searchPlaceholder')}
              value={search}
              onValueChange={setSearch}
              clearLabel={t('trackedSection.clearSearch')}
              isPending={isPending}
            />
          </div>
          <ToggleGroup
            aria-label={t('listView.label')}
            size="field"
            value={view}
            onValueChange={handleViewChange}
            options={[
              {
                value: EXPIRY_LIST_VIEWS.TRACKED,
                label: t('listView.tracked', { count: trackedProducts.length }),
              },
              {
                value: EXPIRY_LIST_VIEWS.UNTRACKED,
                label: t('listView.untracked', { count: untrackedCount }),
              },
            ]}
          />
          <ActiveFiltersBadge count={search.trim() ? 1 : 0} onClear={handleClear} isPending={isPending} />
        </div>

        <RecentReportsDialog subdomain={subdomain} isOwnerOrAdmin={isOwnerOrAdmin} pendingCount={pendingCount} />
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
          search={search}
        />
      )}
    </div>
  );
}
