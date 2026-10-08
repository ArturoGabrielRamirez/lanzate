import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Skeleton for the variants list in the admin detail page.
 * Mimics the column header row and 3 variant card rows.
 */
export function ProductAdminVariantsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {/* Column header (desktop) */}
      <div className="hidden items-center gap-4 px-4 md:flex">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-16" />
      </div>

      {/* Variant rows */}
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}
