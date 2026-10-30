import {
  ANALYTICS_SKELETON_CHANNEL_ROWS,
  ANALYTICS_SKELETON_CHART_BARS,
  ANALYTICS_SKELETON_KPI_CARDS,
  ANALYTICS_SKELETON_TOP_PRODUCT_ROWS,
} from '@/features/analytics/constants/analytics-skeleton.constants';
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/** Header of an analytics card: the icon and the title. */
function AnalyticsCardHeaderSkeleton() {
  return (
    <BaseCardHeader
      icon={<Skeleton className="size-4 rounded-xs" />}
      title={<Skeleton className="h-3 w-28" />}
    />
  );
}

/** A ranked row (top products, channels): thumbnail, two lines and a value. */
function AnalyticsRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Skeleton className="size-10 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-3 w-1/4" />
      </div>
      <Skeleton className="h-4 w-16 shrink-0" />
    </div>
  );
}

/**
 * Loading twin of the analytics page: the period filters, the KPI cards, the sales chart and
 * the top products and channel cards, in the same grid as the loaded page.
 */
export function AnalyticsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-9 w-56 rounded-md" />
        <Skeleton className="h-9 w-44 rounded-md" />
        <Skeleton className="ml-auto h-9 w-32 rounded-md" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: ANALYTICS_SKELETON_KPI_CARDS }).map((_, index) => (
          <BaseCard key={index} rounded="md" size="sm" padding="none" grainy divided>
            <AnalyticsCardHeaderSkeleton />
            <BaseCardContent className="flex flex-col gap-2 p-4">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3 w-32" />
            </BaseCardContent>
          </BaseCard>
        ))}
      </div>

      <BaseCard rounded="md" size="sm" padding="none" grainy divided>
        <AnalyticsCardHeaderSkeleton />
        <BaseCardContent className="p-4 pt-2">
          <div className="flex h-32.5 items-end gap-3">
            {Array.from({ length: ANALYTICS_SKELETON_CHART_BARS }).map((_, index) => (
              <Skeleton key={index} className="h-20 flex-1 rounded-md" />
            ))}
          </div>
        </BaseCardContent>
      </BaseCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[ANALYTICS_SKELETON_TOP_PRODUCT_ROWS, ANALYTICS_SKELETON_CHANNEL_ROWS].map((rows, card) => (
          <BaseCard key={card} rounded="md" size="sm" padding="none" grainy divided>
            <AnalyticsCardHeaderSkeleton />
            <BaseCardContent>
              <div className="flex flex-col divide-y divide-border">
                {Array.from({ length: rows }).map((_, index) => (
                  <AnalyticsRowSkeleton key={index} />
                ))}
              </div>
            </BaseCardContent>
          </BaseCard>
        ))}
      </div>
    </div>
  );
}
