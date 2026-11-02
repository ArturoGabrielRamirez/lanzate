import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import {
  AnalyticsChannelBreakdown,
  AnalyticsCsvExport,
  AnalyticsFilters,
  AnalyticsKpiCards,
  AnalyticsSalesChart,
  AnalyticsTopProducts,
} from '@/features/analytics/components';
import { getAnalyticsChannelBreakdownData } from '@/features/analytics/data/get-analytics-channel-breakdown.data';
import { getAnalyticsChartData } from '@/features/analytics/data/get-analytics-chart.data';
import { getAnalyticsKpisData } from '@/features/analytics/data/get-analytics-kpis.data';
import { getAnalyticsTopProductsData } from '@/features/analytics/data/get-analytics-top-products.data';
import type { AnalyticsPageProps } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';
import { requireAuth } from '@/features/auth/utils';
import { ContainerInner } from '@/features/global/components/container';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { getStoreBranchesData } from '@/features/stores/data/get-store-branches.data';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('store.analytics');

  return {
    title: t('pageTitle'),
    description: t('pageDescription'),
  };
}

/**
 * Analytics Page
 *
 * Displays revenue KPIs, sales trend chart, top products, and channel breakdown
 * for the selected period and branch.
 * Gated by can_view_reports — same pattern as the /history page.
 */
export default async function AnalyticsPage({ params, searchParams }: AnalyticsPageProps) {
  const { subdomain, locale } = await params;
  const resolvedSearchParams = await searchParams;

  const { dbUser } = await requireAuth();

  const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
  if (!accessContext) notFound();
  if (accessContext.store.deletedAt) notFound();

  if (!accessContext.isOwner && !accessContext.permissions.can_view_reports) {
    return (
      <ContainerInner className="grow flex flex-col">
        <StoreAccessDenied
          storeName={accessContext.store.name}
          backHref={`/${locale}/stores/${subdomain}`}
        />
      </ContainerInner>
    );
  }

  // Resolve URL params (passed from client AnalyticsFilters via nuqs / shallow: false)
  const period = typeof resolvedSearchParams.period === 'string' ? resolvedSearchParams.period : '30d';
  const dateFrom = typeof resolvedSearchParams.dateFrom === 'string' ? resolvedSearchParams.dateFrom : '';
  const dateTo = typeof resolvedSearchParams.dateTo === 'string' ? resolvedSearchParams.dateTo : '';
  const branchId = typeof resolvedSearchParams.branchId === 'string' ? resolvedSearchParams.branchId : '';

  const storeIdValue = accessContext.store.id;

  const { from, to, priorFrom, priorTo } = computePeriodDates(period, dateFrom || undefined, dateTo || undefined);
  const granularity = resolveChartGranularity(period, dateFrom || undefined, dateTo || undefined);

  // Fetch branches for the filter dropdown
  const branches = await getStoreBranchesData(storeIdValue);
  const serializedBranches = branches.map((b) => ({ id: b.id, name: b.name }));

  // Fetch all analytics data server-side in parallel
  const [kpis, chartData, topProducts, channelBreakdown] = await Promise.all([
    getAnalyticsKpisData({
      storeId: storeIdValue,
      dateFrom: from,
      dateTo: to,
      priorFrom,
      priorTo,
      branchId: branchId || undefined,
    }),
    getAnalyticsChartData({
      storeId: storeIdValue,
      dateFrom: from,
      dateTo: to,
      branchId: branchId || undefined,
      granularity,
    }),
    getAnalyticsTopProductsData({
      storeId: storeIdValue,
      dateFrom: from,
      dateTo: to,
      branchId: branchId || undefined,
    }),
    getAnalyticsChannelBreakdownData({
      storeId: storeIdValue,
      dateFrom: from,
      dateTo: to,
      branchId: branchId || undefined,
    }),
  ]);

  return (
    <ContainerInner className="grow flex flex-col gap-3">
      {/* Period and branch filters — client component; export button slotted on the right */}
      <AnalyticsFilters
        branches={serializedBranches}
        action={
          <AnalyticsCsvExport
            kpis={kpis}
            chartData={chartData}
            subdomain={subdomain}
            period={period}
          />
        }
      />

      {/* KPI cards row */}
      <Suspense fallback={null}>
        <AnalyticsKpiCards kpis={kpis} />
      </Suspense>

      {/* Sales trend chart with the channel breakdown beside it (which folds down to its title) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2 lg:[&>*]:h-full">
          <Suspense fallback={null}>
            <AnalyticsSalesChart data={chartData} granularity={granularity} />
          </Suspense>
        </div>
        <div className="lg:self-start">
          <Suspense fallback={null}>
            <AnalyticsChannelBreakdown channels={channelBreakdown} />
          </Suspense>
        </div>
      </div>

      {/* Top products — the first few, with a button for the rest */}
      <Suspense fallback={null}>
        <AnalyticsTopProducts products={topProducts} />
      </Suspense>
    </ContainerInner>
  );
}
