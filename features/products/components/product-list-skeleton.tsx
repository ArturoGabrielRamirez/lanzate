import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

const SKELETON_ROWS = 5;

/**
 * ProductListSkeleton Component
 *
 * Fallback UI displayed inside the Suspense boundary while
 * ProductListFetcher is resolving. Mirrors the visual structure
 * of ProductListContainer so the layout does not shift on load.
 */
export function ProductListSkeleton() {
    return (
        <div className="flex w-full flex-col gap-4">
            {/* Filters bar skeleton */}
            <div className="flex items-center gap-3">
                <Skeleton className="h-9 flex-1" />
                <Skeleton className="h-9 w-36" />
                <Skeleton className="h-9 w-36" />
                <Skeleton className="h-9 w-24" />
            </div>

            {/* Column header row skeleton */}
            <Skeleton className="h-10 w-full rounded-lg" />

            {/* Card row skeletons */}
            <div className="flex flex-col gap-1.5">
                {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
            </div>

            {/* Pagination skeleton */}
            <div className="mt-4 flex items-center justify-between border-t pt-4">
                <div className="flex items-center gap-4">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-8 w-[70px]" />
                </div>
                <div className="flex items-center gap-2">
                    <Skeleton className="h-8 w-24" />
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-24" />
                </div>
            </div>
        </div>
    );
}
