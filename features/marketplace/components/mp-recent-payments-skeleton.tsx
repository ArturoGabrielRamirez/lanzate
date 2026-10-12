import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function MpRecentPaymentsSkeleton() {
  return (
    <BaseCard variant="default" rounded="md">
      <BaseCardHeader title={<Skeleton className="h-4 w-32" />} />
      <BaseCardContent className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-3 items-center">
            <Skeleton className="h-4 w-20 shrink-0" />
            <Skeleton className="h-4 w-24 shrink-0 ml-auto" />
            <Skeleton className="h-5 w-16 shrink-0" />
            <Skeleton className="h-4 w-20 shrink-0 hidden sm:block" />
          </div>
        ))}
      </BaseCardContent>
    </BaseCard>
  );
}
