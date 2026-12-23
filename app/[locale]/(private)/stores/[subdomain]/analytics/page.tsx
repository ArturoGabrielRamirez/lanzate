import { Scale } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { AnalyticsChannelBreakdown } from '@/features/analytics/components/analytics-channel-breakdown';
import { AnalyticsCsvExport } from '@/features/analytics/components/analytics-csv-export';
import { AnalyticsFilters } from '@/features/analytics/components/analytics-filters';
import { AnalyticsKpiCards } from '@/features/analytics/components/analytics-kpi-cards';
import { AnalyticsSalesChart } from '@/features/analytics/components/analytics-sales-chart';
import { AnalyticsTopProducts } from '@/features/analytics/components/analytics-top-products';
import { getAnalyticsChannelBreakdownData } from '@/features/analytics/data/get-analytics-channel-breakdown.data';
import { getAnalyticsChartData } from '@/features/analytics/data/get-analytics-chart.data';
import { getAnalyticsKpisData } from '@/features/analytics/data/get-analytics-kpis.data';
import { getAnalyticsTopProductsData } from '@/features/analytics/data/get-analytics-top-products.data';
import type { AnalyticsPageProps } from '@/features/analytics/types';
import { computePeriodDates } from '@/features/analytics/utils/compute-period-dates';
import { resolveChartGranularity } from '@/features/analytics/utils/resolve-chart-granularity';
import { requireAuth } from '@/features/auth/utils';
import { balanceHref } from '@/features/cash-registers/utils/balance-href';
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available';
import { Button } from '@/features/global/components/button/button';
import { ContainerInner } from '@/features/global/components/container';
import { StoreAccessDenied } from '@/features/stores/components/store-access-denied';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';
import { getStoreBranchesData } from '@/features/stores/data/get-store-branches.data';
import { Link } from '@/i18n/navigation';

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
  const showBalance = isCashRegistersAvailable(storeIdValue);
  const t = await getTranslations('store.analytics');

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
          <div className="flex items-center gap-2">
            {/* Cash registers stage 17: the balance, only for a store with the release flag (spec §4.18) */}
            {showBalance && (
              <Button
                asChild
                variant="outline"
                size="field"
                className="gap-1.5"
                hideTextOnMobile
                aria-label={t('balance.openButton')}
              >
                <Link href={balanceHref(subdomain)}>
                  <Scale className="size-3.5" aria-hidden="true" />
                  <span className="max-md:hidden">{t('balance.openButton')}</span>
                </Link>
              </Button>
            )}
            <AnalyticsCsvExport
              kpis={kpis}
              chartData={chartData}
              subdomain={subdomain}
              period={period}
            />
          </div>
        }
      />

      {/* KPI cards row */}
      <Suspense fallback={null}>
        <AnalyticsKpiCards kpis={kpis} />
      </Suspense>

      {/* Chart with the channel strip under it, and the top products beside them: the page fits one screen */}
      <div className="grid grow grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="flex flex-col gap-3 lg:col-span-2">
          {/* The chart takes the height the row has left */}
          <div className="flex flex-1 flex-col [&>*]:flex-1">
            <Suspense fallback={null}>
              <AnalyticsSalesChart data={chartData} granularity={granularity} />
            </Suspense>
          </div>
          <Suspense fallback={null}>
            <AnalyticsChannelBreakdown channels={channelBreakdown} />
          </Suspense>
        </div>
        {/* The first few products, with a button for the rest (which scrolls inside the card) */}
        <div className="flex flex-col [&>*]:flex-1">
          <Suspense fallback={null}>
            <AnalyticsTopProducts products={topProducts} />
          </Suspense>
        </div>
      </div>
    </ContainerInner>
  );
}
