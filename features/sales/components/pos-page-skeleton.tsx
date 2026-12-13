import { Container } from '@/features/global/components/container'
import { IndustrialCard } from '@/features/global/components/industrial-card'
import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame'
import { PosSearchResultSkeleton } from '@/features/sales/components/pos-search-result-skeleton'
import { Skeleton } from '@/features/shadcn/components/ui/skeleton'

/**
 * The loading twin of the POS page (`new-sale/loading.tsx`): the same blueprint sheet, the context bar's outline and the same
 * two-column grid as `PosPageContent` (search + results on the left, the cart card on the right),
 * built from the same pieces so it does not jump when the real page replaces it. No providers and no
 * translations: it only draws the shape.
 */
export function PosPageSkeleton() {
  return (
    <BlueprintFrame wide fixedPadding fillHeight>
      <Container className="grow flex p-0" innerClassName="grow flex flex-col">
        <div className="flex flex-col gap-4 grow min-h-0">
          {/* The context bar's shape: the store and branch, the shift, and the buttons on the right */}
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-6 w-28" />
            <span className="flex-1" />
            <Skeleton className="h-8 w-24" />
          </div>
          <div className="grid grid-cols-1 flex-1 min-h-0 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="hidden lg:flex flex-col gap-4 min-h-0">
              <div className="flex flex-col gap-3 p-4">
                <Skeleton className="h-10 w-full" />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {Array.from({ length: 4 }, (_, i) => (
                    <PosSearchResultSkeleton key={i} />
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-4 min-h-0 p-4">
              <IndustrialCard tag={<Skeleton className="h-3 w-20" />} className="w-full">
                <div className="flex flex-col gap-3 p-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              </IndustrialCard>
            </div>
          </div>
        </div>
      </Container>
    </BlueprintFrame>
  )
}
