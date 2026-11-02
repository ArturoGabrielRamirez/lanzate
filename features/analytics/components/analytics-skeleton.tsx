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

/** A ranked row of the top products card: a rounded box, as tall as the loaded row, with the icon, two lines and the amount. */
function AnalyticsRowSkeleton() {
  return (
    <div className="flex h-17 items-center gap-3 rounded-lg border border-border px-3">
      <Skeleton className="size-6 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Skeleton className="h-3.5 w-2/5" />
        <Skeleton className="h-2.5 w-1/5" />
      </div>
      <Skeleton className="h-3.5 w-16 shrink-0" />
    </div>
  );
}

/** A channel tile: icon, amount and the orders line. */
function AnalyticsChannelSkeleton() {
  return (
    <div className="flex h-22 flex-col items-center justify-center gap-2 rounded-lg border border-border">
      <Skeleton className="size-6 rounded-md" />
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-3 w-32" />
    </div>
  );
}

/**
 * Loading twin of the analytics page: the period filters, the KPI cards, the sales chart with the
 * channel card beside it and the top products card, in the same grid as the loaded page.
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
          <BaseCard key={index} rounded="md" size="sm" padding="none" grainy divided>
            <AnalyticsCardHeaderSkeleton />
            <BaseCardContent className="p-2.5">
              <div className="flex h-17 flex-col items-center justify-center gap-2 rounded-lg border border-border">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
            </BaseCardContent>
          </BaseCard>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
        <BaseCard rounded="md" size="sm" padding="none" grainy divided className="lg:col-span-2">
          <AnalyticsCardHeaderSkeleton />
          <BaseCardContent className="p-4">
            <div className="flex h-32.5 items-end gap-3">
              {Array.from({ length: ANALYTICS_SKELETON_CHART_BARS }).map((_, index) => (
                <Skeleton key={index} className="h-20 flex-1 rounded-md" />
              ))}
            </div>
          </BaseCardContent>
        </BaseCard>
        <BaseCard rounded="md" size="sm" padding="none" grainy divided>
          <AnalyticsCardHeaderSkeleton />
          <BaseCardContent className="grid grid-cols-1 gap-3 p-3">
            {Array.from({ length: ANALYTICS_SKELETON_CHANNELS }).map((_, index) => (
              <AnalyticsChannelSkeleton key={index} />
            ))}
          </BaseCardContent>
        </BaseCard>
      </div>

      <BaseCard rounded="md" size="sm" padding="none" grainy divided>
        <AnalyticsCardHeaderSkeleton />
        <BaseCardContent className="flex flex-col divide-y divide-border px-3 py-2.5">
          {Array.from({ length: ANALYTICS_SKELETON_TOP_PRODUCT_ROWS }).map((_, index) => (
            <AnalyticsRowSkeleton key={index} />
          ))}
        </BaseCardContent>
      </BaseCard>
    </div>
  );
}
