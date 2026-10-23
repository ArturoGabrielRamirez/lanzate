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
import { Button } from '@/features/shadcn/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import {
    DropDrawer,
    DropDrawerContent,
    DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Input } from '@/features/shadcn/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/features/shadcn/components/ui/select';
import { StorefrontFilterSidebar } from '@/features/storefront/components/storefront-filter-sidebar';
import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import { STOREFRONT_SEARCH_DEBOUNCE_MS } from '@/features/storefront/constants';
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
                                <Input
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
                                    style={{
                                        color: 'var(--sf-text)',
                                        borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
                                    }}
                                    aria-label={t('searchLabel')}
                                />
                            </div>

                            {/* Mobile filter trigger */}
                            {facets.length > 0 && (
                                <DropDrawer
                                    open={isMobileFiltersOpen}
                                    onOpenChange={setIsMobileFiltersOpen}
                                    shouldScaleBackground={false}
                                >
                                    <DropDrawerTrigger asChild>
                                        <Button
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
                                                <span
                                                    className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                                                    style={{ backgroundColor: 'var(--sf-primary)' }}
                                                >
                                                    {activeFilterCount}
                                                </span>
                                            )}
                                        </Button>
                                    </DropDrawerTrigger>
                                    <DropDrawerContent className="bg-[var(--sf-bg)] text-[var(--sf-text)]">
                                        <div className="px-4 pb-4 pt-2">
                                            <label
                                                htmlFor="storefront-mobile-sort"
                                                className="mb-2 block text-sm font-medium"
                                                style={{ color: 'var(--sf-text)' }}
                                            >
                                                {t('sortBy')}
                                            </label>
                                            <Select value={sort} onValueChange={handleSortChange}>
                                                <SelectTrigger
                                                    id="storefront-mobile-sort"
                                                    className="w-full"
                                                    style={{
                                                        borderColor: 'color-mix(in srgb, var(--sf-text) 20%, transparent)',
                                                        color: 'var(--sf-text)',
                                                    }}
                                                >
                                                    <SelectValue>{currentSortLabel}</SelectValue>
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {sortOptions.map((option) => (
                                                        <SelectItem key={option.value} value={option.value}>
                                                            {option.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div
                                            className="mx-4 border-t"
                                            style={{ borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}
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
                                            style={{ borderColor: 'color-mix(in srgb, var(--sf-text) 12%, transparent)' }}
                                        >
                                            <Button
                                                variant="ghost"
                                                disabled={activeFilterCount === 0}
                                                onClick={() => setQuery({ attrs: null, page: 1 })}
                                                style={{ color: 'var(--sf-text)' }}
                                            >
                                                {tFilters('clear')}
                                            </Button>
                                            <Button
                                                onClick={() => setIsMobileFiltersOpen(false)}
                                                className="rounded-md border-0 px-4 py-2 text-sm font-medium"
                                                style={{
                                                    backgroundColor: 'var(--sf-primary)',
                                                    color: 'var(--sf-primary-foreground, white)',
                                                }}
                                            >
                                                {tFilters('done')}
                                            </Button>
                                        </div>
                                    </DropDrawerContent>
                                </DropDrawer>
                            )}
                        </div>

                        <div className="hidden items-center gap-2 lg:flex">
                            {/* Sort dropdown */}
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        variant="outline"
                                        className="justify-between gap-2 min-w-[160px]"
                                        style={{
                                            borderColor: 'var(--sf-primary)',
                                            color: 'var(--sf-primary)',
                                        }}
                                    >
                                        <span className="truncate">{currentSortLabel}</span>
                                        <ChevronDown className="h-4 w-4 shrink-0" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                    {sortOptions.map((option) => (
                                        <DropdownMenuItem
                                            key={option.value}
                                            onClick={() => handleSortChange(option.value)}
                                            className={sort === option.value ? 'bg-accent text-accent-foreground' : ''}
                                        >
                                            {option.label}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>

                            {/* Clear filters */}
                            {hasActiveFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearFilters}
                                    aria-label={t('clearFilters')}
                                    style={{ color: 'var(--sf-text)' }}
                                >
                                    <X className="h-4 w-4" />
                                    <span className="ml-1 text-xs">{t('clear')}</span>
                                </Button>
                            )}
                        </div>

                        {/* Result count */}
                        <p
                            className="text-sm sm:ml-auto"
                            style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
                        >
                            {t('resultCount', { count: totalCount })}
                        </p>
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
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1}
                                onClick={() => handlePageChange(page - 1)}
                                style={{ color: 'var(--sf-text)' }}
                            >
                                {t('previous')}
                            </Button>

                            <span
                                className="text-sm"
                                style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
                            >
                                {t('pagination', { page, totalPages })}
                            </span>

                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= totalPages}
                                onClick={() => handlePageChange(page + 1)}
                                style={{ color: 'var(--sf-text)' }}
                            >
                                {t('next')}
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
