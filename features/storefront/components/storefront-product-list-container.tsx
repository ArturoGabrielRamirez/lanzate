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

import { Search, ChevronDown, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useTransition } from 'react';

import { PRODUCT_DEFAULT_SORT } from '@/features/products/constants';
import { getProductSortOptions } from '@/features/products/constants/product-sort.constants';
import { Button } from '@/features/shadcn/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import { Input } from '@/features/shadcn/components/ui/input';
import { StorefrontProductGrid } from '@/features/storefront/components/storefront-product-grid';
import { STOREFRONT_SEARCH_DEBOUNCE_MS } from '@/features/storefront/constants';
import type { StorefrontProductListContainerProps } from '@/features/storefront/types/storefront.types';

// ─── nuqs parsers ────────────────────────────────────────────────────────────

const listParsers = {
    search: parseAsString.withDefault(''),
    sort: parseAsString.withDefault(PRODUCT_DEFAULT_SORT),
    page: parseAsInteger.withDefault(1),
};

// ─── Component ───────────────────────────────────────────────────────────────

export function StorefrontProductListContainer({
    initialProducts,
    totalPages,
    totalCount,
    storeSubdomain,
}: StorefrontProductListContainerProps) {
    const t = useTranslations('storefront.productList')
    const tSort = useTranslations('products.sortOptions')
    const [isPending, startTransition] = useTransition();

    const [{ search, sort, page }, setQuery] = useQueryStates(listParsers, {
        shallow: false,          // triggers server re-fetch when URL changes
        startTransition,
    });

    const sortOptions = getProductSortOptions(tSort)
    const currentSortLabel =
        sortOptions.find((o) => o.value === sort)?.label ?? t('sortBy');

    const hasActiveFilters = search !== '' || sort !== PRODUCT_DEFAULT_SORT;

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
        setQuery({ search: null, sort: null, page: 1 });
    }

    return (
        <div className={isPending ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            {/* ── Filters bar ── */}
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                {/* Search input */}
                <div className="relative flex-1 sm:max-w-xs">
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

                <div className="flex items-center gap-2">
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
    );
}
