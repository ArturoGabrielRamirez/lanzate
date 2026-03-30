"use client";

import { useTranslations } from 'next-intl';
import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { BranchFilters } from '@/features/stores/components/branch-filters';

const SKELETON_ROWS = 5;

/**
 * BranchListSkeleton Component
 *
 * Fallback UI displayed inside the Suspense boundary while
 * BranchListFetcher is resolving. Mirrors BranchListContainer layout
 * to avoid layout shift on load.
 */
export function BranchListSkeleton() {
    const t = useTranslations('store.branchSkeleton')
    const [searchParams] = useQueryStates({
        search: parseAsString.withDefault(''),
        sort: parseAsString.withDefault('createdAt-desc'),
        page: parseAsInteger.withDefault(1),
        pageSize: parseAsInteger.withDefault(10),
    });

    const noop = () => {};

    return (
        <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
            <div className="flex flex-1 flex-col gap-2">
                <BranchFilters
                    search={searchParams.search}
                    sort={searchParams.sort}
                    isPending={true}
                    onSearchChange={noop}
                    onSortChange={noop}
                    onClearFilters={noop}
                    layout="row"
                    onLayoutChange={noop}
                />

                <div className="flex w-full flex-col gap-1.5">
                    {/* Column header row */}
                    <div className="flex items-center rounded-lg border bg-muted/40 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ring-1 ring-border/50">
                        <div className="flex h-8 min-w-50 flex-1 items-center">{t('branchColumn')}</div>
                        <div className="flex flex-1 items-center">{t('addressColumn')}</div>
                        <div className="flex flex-1 items-center">{t('contactColumn')}</div>
                        <div className="flex flex-1 items-center">{t('scheduleColumn')}</div>
                        <div className="flex w-25 items-center justify-end pr-2 text-right">{t('actionsColumn')}</div>
                    </div>

                    <div className="flex flex-col gap-2">
                        {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                            <Skeleton key={i} className="h-16 w-full rounded-xl" />
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
