'use client';

/**
 * Storefront Product List Container (Client Component)
 *
 * Manages search, sort, and pagination URL state via nuqs.
 * Receives initial data from its Server Component parent and updates
 * the URL when the user interacts with filters — the server then
 * re-fetches with the new searchParams, maintaining server-first approach.
 *
 * Pattern:
 *   Server Component reads searchParams → fetches data →
 *   passes to this container → user filters → URL updates →
 *   Server Component re-renders with new searchParams
 */

import { Search, ChevronDown, Filter, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsJson, parseAsString, useQueryStates } from 'nuqs';
import { useState, useTransition } from 'react';

import { PRODUCT_DEFAULT_SORT } from '@/features/products/constants';
import { getProductSortOptions } from '@/features/products/constants/product-sort.constants';
import type { ProductAttributeFilter } from '@/features/products/types/product.types';
import { StorefrontFilterSidebar } from '@/features/storefront/components/storefront-filter-sidebar';
import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import { StorefrontBadge } from '@/features/storefront/components/ui/storefront-badge';
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button';
import { StorefrontDropDrawer, StorefrontDropDrawerContent, StorefrontDropDrawerTrigger } from '@/features/storefront/components/ui/storefront-drop-drawer';
import { StorefrontDropdownMenu, StorefrontDropdownMenuContent, StorefrontDropdownMenuItem, StorefrontDropdownMenuTrigger } from '@/features/storefront/components/ui/storefront-dropdown-menu';
import { StorefrontInput } from '@/features/storefront/components/ui/storefront-input';
import { StorefrontSelect, StorefrontSelectContent, StorefrontSelectItem, StorefrontSelectTrigger, StorefrontSelectValue } from '@/features/storefront/components/ui/storefront-select';
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text';
import { STOREFRONT_SEARCH_DEBOUNCE_MS } from '@/features/storefront/constants';
import { STOREFRONT_BORDER_STYLE, STOREFRONT_MUTED_TEXT_STYLE } from '@/features/storefront/constants/storefront-ui.constants';
import type { StorefrontProductListContainerProps } from '@/features/storefront/types/storefront.types';
import { isAttributeFilterArray } from '@/features/storefront/utils/parse-attrs-param';

// ─── nuqs parsers ────────────────────────────────────────────────────────────

const attrsParser = parseAsJson<ProductAttributeFilter[]>((value) =>
    isAttributeFilterArray(value) ? value : null
).withDefault([]);

const listParsers = {
    search: parseAsString.withDefault(''),
    sort: parseAsString.withDefault(PRODUCT_DEFAULT_SORT),
    page: parseAsInteger.withDefault(1),
    attrs: attrsParser,
};

// ─── Component ───────────────────────────────────────────────────────────────

export function StorefrontProductListContainer({
    initialProducts,
    totalPages,
    totalCount,
    storeSubdomain,
    facets,
}: StorefrontProductListContainerProps) {
    const t = useTranslations('storefront.productList')
    const tFilters = useTranslations('storefront.filters')
    const tSort = useTranslations('products.sortOptions')
    const [isPending, startTransition] = useTransition();
    const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

    const [{ search, sort, page, attrs }, setQuery] = useQueryStates(listParsers, {
        shallow: false,          // triggers server re-fetch when URL changes
        startTransition,
    });

    const sortOptions = getProductSortOptions(tSort)
    const currentSortLabel =
        sortOptions.find((o) => o.value === sort)?.label ?? t('sortBy');

    const activeFilterCount = attrs.reduce((sum, group) => sum + group.values.length, 0);
    const hasActiveFilters = search !== '' || sort !== PRODUCT_DEFAULT_SORT || activeFilterCount > 0;

    function handleSearchChange(value: string) {
        setQuery({ search: value || null, page: 1 });
    }

    function handleSortChange(value: string) {
        setQuery({ sort: value, page: 1 });
    }

    function handlePageChange(newPage: number) {
        setQuery({ page: newPage });
    }

    function handleClearFilters() {
        setQuery({ search: null, sort: null, attrs: null, page: 1 });
    }

    function handleToggleFacetValue(definitionId: string, value: string) {
        const next = attrs.map((group) => ({ ...group, values: [...group.values] }));
        const group = next.find((g) => g.definitionId === definitionId);
        if (group) {
            const i = group.values.indexOf(value);
            if (i >= 0) group.values.splice(i, 1);
            else group.values.push(value);
            if (group.values.length === 0) next.splice(next.indexOf(group), 1);
        } else {
            next.push({ definitionId, values: [value] });
        }
        setQuery({ attrs: next.length > 0 ? next : null, page: 1 });
    }

    return (
        <div className={isPending ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
                {/* ── Desktop sidebar ── */}
                {facets.length > 0 && (
                    <aside className="hidden lg:block lg:w-64 lg:shrink-0">
                        <StorefrontFilterSidebar
                            facets={facets}
                            selected={attrs}
                            onToggle={handleToggleFacetValue}
                        />
                    </aside>
                )}

                <div className="flex-1">
                    {/* ── Filters bar ── */}
                    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="flex w-full min-w-0 items-center gap-2 sm:flex-1 lg:w-auto lg:flex-none">
                            {/* Search input */}
                            <div className="relative min-w-0 flex-1 sm:max-w-xs">
                                <Search
                                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 pointer-events-none"
                                    style={{ color: 'color-mix(in srgb, var(--sf-text) 50%, transparent)' }}
                                />
                                <StorefrontInput
                                    type="search"
                                    placeholder={t('searchPlaceholder')}
                                    defaultValue={search}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // Debounce via a small timeout to avoid hammering the router
                                        clearTimeout((window as typeof window & { _sfSearchTimeout?: ReturnType<typeof setTimeout> })._sfSearchTimeout);
                                        (window as typeof window & { _sfSearchTimeout?: ReturnType<typeof setTimeout> })._sfSearchTimeout = setTimeout(() => handleSearchChange(val), STOREFRONT_SEARCH_DEBOUNCE_MS);
                                    }}
                                    className="pl-10"
                                    aria-label={t('searchLabel')}
                                />
                            </div>

                            {/* Mobile filter trigger */}
                            {facets.length > 0 && (
                                <StorefrontDropDrawer
                                    open={isMobileFiltersOpen}
                                    onOpenChange={setIsMobileFiltersOpen}
                                    shouldScaleBackground={false}
                                >
                                    <StorefrontDropDrawerTrigger asChild>
                                        <StorefrontButton
                                            variant="outline"
                                            size="icon"
                                            className="relative shrink-0 lg:hidden"
                                            style={{
                                                borderColor: 'var(--sf-primary)',
                                                color: 'var(--sf-primary)',
                                            }}
                                            aria-label={tFilters('title')}
                                        >
                                            <Filter className="h-4 w-4" />
                                            {activeFilterCount > 0 && (
                                                <StorefrontBadge className="absolute -right-1.5 -top-1.5 h-4 min-w-4 justify-center px-1 text-[10px] font-bold">
                                                    {activeFilterCount}
                                                </StorefrontBadge>
                                            )}
                                        </StorefrontButton>
                                    </StorefrontDropDrawerTrigger>
                                    <StorefrontDropDrawerContent title={tFilters('title')}>
                                        <div className="px-4 pb-4 pt-2">
                                            <label
                                                htmlFor="storefront-mobile-sort"
                                                className="mb-2 block text-sm font-medium"
                                                style={{ color: 'var(--sf-text)' }}
                                            >
                                                {t('sortBy')}
                                            </label>
                                            <StorefrontSelect value={sort} onValueChange={handleSortChange}>
                                                <StorefrontSelectTrigger
                                                    id="storefront-mobile-sort"
                                                    className="w-full"
                                                >
                                                    <StorefrontSelectValue>{currentSortLabel}</StorefrontSelectValue>
                                                </StorefrontSelectTrigger>
                                                <StorefrontSelectContent>
                                                    {sortOptions.map((option) => (
                                                        <StorefrontSelectItem key={option.value} value={option.value}>
                                                            {option.label}
                                                        </StorefrontSelectItem>
                                                    ))}
                                                </StorefrontSelectContent>
                                            </StorefrontSelect>
                                        </div>
                                        <div
                                            className="mx-4 border-t"
                                            style={STOREFRONT_BORDER_STYLE}
                                        />
                                        <div className="px-4">
                                            <StorefrontFilterSidebar
                                                facets={facets}
                                                selected={attrs}
                                                onToggle={handleToggleFacetValue}
                                            />
                                        </div>
                                        <div
                                            className="flex items-center justify-between gap-3 border-t px-4 py-3"
                                            style={STOREFRONT_BORDER_STYLE}
                                        >
                                            <StorefrontButton
                                                variant="ghost"
                                                disabled={activeFilterCount === 0}
                                                onClick={() => setQuery({ attrs: null, page: 1 })}
                                            >
                                                {tFilters('clear')}
                                            </StorefrontButton>
                                            <StorefrontButton onClick={() => setIsMobileFiltersOpen(false)} className="px-4">
                                                {tFilters('done')}
                                            </StorefrontButton>
                                        </div>
                                    </StorefrontDropDrawerContent>
                                </StorefrontDropDrawer>
                            )}
                        </div>

                        <div className="hidden items-center gap-2 lg:flex">
                            {/* Sort dropdown */}
                            <StorefrontDropdownMenu>
                                <StorefrontDropdownMenuTrigger asChild>
                                    <StorefrontButton
                                        variant="outline"
                                        className="justify-between gap-2 min-w-[160px]"
                                        style={{
                                            borderColor: 'var(--sf-primary)',
                                            color: 'var(--sf-primary)',
                                        }}
                                    >
                                        <span className="truncate">{currentSortLabel}</span>
                                        <ChevronDown className="h-4 w-4 shrink-0" />
                                    </StorefrontButton>
                                </StorefrontDropdownMenuTrigger>
                                <StorefrontDropdownMenuContent align="end" className="w-48">
                                    {sortOptions.map((option) => (
                                        <StorefrontDropdownMenuItem
                                            key={option.value}
                                            onClick={() => handleSortChange(option.value)}
                                            className={sort === option.value ? 'bg-accent text-accent-foreground' : ''}
                                        >
                                            {option.label}
                                        </StorefrontDropdownMenuItem>
                                    ))}
                                </StorefrontDropdownMenuContent>
                            </StorefrontDropdownMenu>

                            {/* Clear filters */}
                            {hasActiveFilters && (
                                <StorefrontButton
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearFilters}
                                    aria-label={t('clearFilters')}
                                >
                                    <X className="h-4 w-4" />
                                    <span className="ml-1 text-xs">{t('clear')}</span>
                                </StorefrontButton>
                            )}
                        </div>

                        {/* Result count */}
                        <StorefrontText size="xs" muted className="text-sm sm:ml-auto">
                            {t('resultCount', { count: totalCount })}
                        </StorefrontText>
                    </div>

                    {/* ── Products grid ── */}
                    <StorefrontProductGrid
                        products={initialProducts}
                        storeSubdomain={storeSubdomain}
                        emptyMessage={t('noResults')}
                    />

                    {/* ── Pagination ── */}
                    {totalPages > 1 && (
                        <div className="mt-10 flex items-center justify-center gap-3">
                            <StorefrontButton
                                variant="outline"
                                size="sm"
                                disabled={page <= 1}
                                onClick={() => handlePageChange(page - 1)}
                            >
                                {t('previous')}
                            </StorefrontButton>

                            <span
                                className="text-sm"
                                style={STOREFRONT_MUTED_TEXT_STYLE}
                            >
                                {t('pagination', { page, totalPages })}
                            </span>

                            <StorefrontButton
                                variant="outline"
                                size="sm"
                                disabled={page >= totalPages}
                                onClick={() => handlePageChange(page + 1)}
                            >
                                {t('next')}
                            </StorefrontButton>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
