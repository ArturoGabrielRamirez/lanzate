import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function OrderDetailSectionSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-5 w-32" />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-xl" />
      ))}
    </div>
  );
}
