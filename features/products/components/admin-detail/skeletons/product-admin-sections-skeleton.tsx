import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

const SECTION_BODY_HEIGHTS = ['h-10', 'h-20', 'h-24'] as const;

export function ProductAdminSectionsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {SECTION_BODY_HEIGHTS.map((height) => (
        <div key={height} className="rounded-xl border bg-muted/20 p-4 flex flex-col gap-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className={`${height} rounded-lg`} />
        </div>
      ))}
    </div>
  );
}
