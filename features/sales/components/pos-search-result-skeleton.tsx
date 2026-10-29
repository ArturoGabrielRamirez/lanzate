import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

export function PosSearchResultSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
      <Skeleton className="size-10 shrink-0" />
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-7 w-14 shrink-0" />
    </div>
  )
}
