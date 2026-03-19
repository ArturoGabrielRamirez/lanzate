import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Skeleton for the product images gallery in the admin detail page.
 * Mimics the main image + thumbnail strip layout.
 */
export function ProductAdminImagesSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {/* Main image */}
      <Skeleton className="aspect-square w-full rounded-xl" />
      {/* Thumbnail strip */}
      <div className="flex gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-16 shrink-0 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
