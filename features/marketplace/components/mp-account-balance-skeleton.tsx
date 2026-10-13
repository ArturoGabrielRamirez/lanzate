import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function MpAccountBalanceSkeleton() {
  return (
    <BaseCard variant="default" rounded="md">
      <BaseCardHeader title={<Skeleton className="h-4 w-36" />} />
      <BaseCardContent className="flex flex-col gap-3">
        <div className="flex justify-between gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-5 w-28" />
        </div>
        <div className="flex justify-between gap-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="border-t border-border pt-3 flex justify-between gap-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-3 w-40" />
      </BaseCardContent>
    </BaseCard>
  );
}
