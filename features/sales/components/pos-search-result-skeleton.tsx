import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/** The loading twin of a result tile in the POS search: same card, a row on phones and a column from md up. */
export function PosSearchResultSkeleton() {
  return (
    <BaseCard rounded="md" padding="none" size="sm" className="gap-0" layout="column">
      <BaseCardHeader
        title={<Skeleton className="h-4 w-3/4" />}
        description={
          <span className="flex flex-col gap-1.5 pt-1">
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-3 w-2/3" />
          </span>
        }
      />
      <BaseCardContent className="py-0">
        <Skeleton className="aspect-video w-full rounded-md" />
      </BaseCardContent>
    </BaseCard>
  )
}
