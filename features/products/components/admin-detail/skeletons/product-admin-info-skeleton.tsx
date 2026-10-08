import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Skeleton for the product info panel in the admin detail page.
 * Mimics SKU badge, name, status badges, description lines, and brand.
 */
export function ProductAdminInfoSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {/* SKU + edit button row */}
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-20 rounded-md" />
      </div>

      {/* Product name */}
      <Skeleton className="h-8 w-3/4" />

      {/* Status badges */}
      <div className="flex gap-2">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>

      {/* Description lines */}
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>

      {/* Brand */}
      <Skeleton className="h-4 w-32" />

      {/* Variant count */}
      <Skeleton className="h-4 w-24" />
    </div>
  );
}
