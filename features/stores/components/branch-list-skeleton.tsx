"use client";

import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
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
                    {/* Column header row — matches grid-cols-[2fr_1.5fr_1fr_1.5fr_160px] */}
                    <BaseSurface
                        grainy
                        rounded="md"
                        variant="muted"
                        padding="sm"
                        className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1.5fr_160px] items-center"
                    >
                        <Skeleton className="h-3 w-16 rounded" />
                        <Skeleton className="h-3 w-16 rounded mx-auto" />
                        <Skeleton className="h-3 w-14 rounded mx-auto" />
                        <Skeleton className="h-3 w-14 rounded mx-auto" />
                        <Skeleton className="h-3 w-12 rounded mx-auto" />
                    </BaseSurface>

                    <div className="flex flex-col gap-2">
                        {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                            <div
                                key={i}
                                className="rounded-md border bg-card"
                            >
                                {/* Mobile skeleton */}
                                <div className="flex items-center gap-3 px-3 py-2.5 md:hidden">
                                    <Skeleton className="size-8 shrink-0 rounded-md" />
                                    <div className="flex flex-1 flex-col gap-1.5">
                                        <Skeleton className="h-3.5 w-32 rounded" />
                                        <Skeleton className="h-2.5 w-20 rounded" />
                                    </div>
                                    <Skeleton className="size-8 rounded-md" />
                                </div>

                                {/* Desktop skeleton — matches grid */}
                                <div className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1.5fr_160px] items-center px-3 py-2.5">
                                    {/* Branch name */}
                                    <div className="flex items-center gap-3">
                                        <Skeleton className="size-8 shrink-0 rounded-md" />
                                        <div className="flex flex-col gap-1.5">
                                            <Skeleton className="h-3.5 w-28 rounded" />
                                            <Skeleton className="h-2.5 w-16 rounded" />
                                        </div>
                                    </div>
                                    {/* Address */}
                                    <div className="flex flex-col gap-1.5 px-3">
                                        <Skeleton className="h-3 w-36 rounded" />
                                    </div>
                                    {/* Contact */}
                                    <div className="flex flex-col gap-1.5 px-3">
                                        <Skeleton className="h-2.5 w-24 rounded" />
                                        <Skeleton className="h-2.5 w-28 rounded" />
                                    </div>
                                    {/* Hours */}
                                    <div className="flex flex-col gap-1.5 px-3">
                                        <Skeleton className="h-2.5 w-32 rounded" />
                                        <Skeleton className="h-2.5 w-20 rounded" />
                                    </div>
                                    {/* Actions */}
                                    <div className="flex items-center justify-center gap-1.5">
                                        <Skeleton className="size-7 rounded-md" />
                                        <Skeleton className="size-7 rounded-md" />
                                        <Skeleton className="size-7 rounded-md" />
                                        <Skeleton className="size-7 rounded-md" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
