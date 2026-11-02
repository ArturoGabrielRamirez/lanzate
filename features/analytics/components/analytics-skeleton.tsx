import {
  ANALYTICS_SKELETON_CHANNELS,
  ANALYTICS_SKELETON_CHART_BARS,
  ANALYTICS_SKELETON_KPI_CARDS,
  ANALYTICS_SKELETON_PERIOD_BUTTONS,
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

/** A compact ranked row of the top products card: the thumbnail, two lines and the amount. */
function AnalyticsRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <Skeleton className="size-8 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-3/5" />
        <Skeleton className="h-2.5 w-1/4" />
      </div>
      <Skeleton className="h-3.5 w-16 shrink-0" />
    </div>
  );
}

/** A metric block (a KPI or a channel): the icon, the title and the value. */
function AnalyticsMetricSkeleton() {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <Skeleton className="size-8 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-28" />
      </div>
    </div>
  );
}

/**
 * Loading twin of the analytics page: the period filters, the KPI blocks, the sales chart with the
 * channel strip under it and the top products card beside them, in the same grid as the loaded page.
 */
export function AnalyticsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {Array.from({ length: ANALYTICS_SKELETON_PERIOD_BUTTONS }).map((_, index) => (
          <Skeleton key={index} className="h-8 w-24 rounded-md" />
        ))}
        <Skeleton className="ml-auto h-8 w-40 rounded-md" />
        <Skeleton className="h-8 w-28 rounded-md" />
        <Skeleton className="h-8 w-32 rounded-md" />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: ANALYTICS_SKELETON_KPI_CARDS }).map((_, index) => (
          <BaseCard key={index} rounded="md" size="sm" padding="none" grainy>
            <AnalyticsMetricSkeleton />
          </BaseCard>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <BaseCard rounded="md" size="sm" padding="none" grainy divided>
            <AnalyticsCardHeaderSkeleton />
            <BaseCardContent className="p-4">
              <div className="flex h-32.5 items-end gap-3">
                {Array.from({ length: ANALYTICS_SKELETON_CHART_BARS }).map((_, index) => (
                  <Skeleton key={index} className="h-20 flex-1 rounded-md" />
                ))}
              </div>
            </BaseCardContent>
          </BaseCard>
          <BaseCard rounded="md" size="sm" padding="none" grainy>
            <div className="grid grid-cols-2 divide-x divide-border">
              {Array.from({ length: ANALYTICS_SKELETON_CHANNELS }).map((_, index) => (
                <AnalyticsMetricSkeleton key={index} />
              ))}
            </div>
          </BaseCard>
        </div>
        <BaseCard rounded="md" size="sm" padding="none" grainy divided>
          <AnalyticsCardHeaderSkeleton />
          <BaseCardContent className="flex flex-col divide-y divide-border">
            {Array.from({ length: ANALYTICS_SKELETON_TOP_PRODUCT_ROWS }).map((_, index) => (
              <AnalyticsRowSkeleton key={index} />
            ))}
          </BaseCardContent>
        </BaseCard>
      </div>

    </div>
  );
}
