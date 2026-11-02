import { BarChart2, ShoppingBag, TrendingUp, Percent } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import type { AnalyticsKpiCardsProps } from '@/features/analytics/types';
import { BaseCard } from '@/features/global/components/base-card';
import { Text } from '@/features/global/components/typography/text/text';
import { formatCurrency, formatNumber } from '@/features/global/utils/format-currency';

/**
 * Formats a trend percentage for display.
 * Returns the signed string (e.g. "+12.5%" or "-3.2%") or "—" if prior is 0.
 */
function formatTrend(current: number, prior: number): { label: string; positive: boolean | null } {
  if (prior === 0) {
    return { label: '—', positive: null };
  }
  const pct = ((current - prior) / prior) * 100;
  const label = `${pct > 0 ? '+' : ''}${formatNumber(pct, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
  return { label, positive: pct >= 0 };
}

/**
 * Analytics KPI Cards
 *
 * Server component — receives pre-fetched KPI data as props.
 * Renders four compact metric cards: Revenue, Completed Orders, AOV, Completion Rate.
 * Each card is a single block (icon, title, value) with a trend line comparing to the prior
 * period, so the row is short and the rest of the page fits next to it.
 */
export async function AnalyticsKpiCards({ kpis }: AnalyticsKpiCardsProps) {
  const t = await getTranslations('store.analytics');
  const { current, prior } = kpis;

  const revenueTrend = formatTrend(current.revenue, prior.revenue);
  const ordersTrend = formatTrend(current.completedOrders, prior.completedOrders);
  const aovTrend = formatTrend(current.aov, prior.aov);
  const rateTrend = formatTrend(current.completionRate, prior.completionRate);

  const cards = [
    {
      key: 'revenue',
      icon: <TrendingUp className="size-4" />,
      title: t('kpi.revenue'),
      value: formatCurrency(current.revenue),
      trend: revenueTrend,
    },
    {
      key: 'completedOrders',
      icon: <ShoppingBag className="size-4" />,
      title: t('kpi.completedOrders'),
      value: formatNumber(current.completedOrders),
      trend: ordersTrend,
    },
    {
      key: 'aov',
      icon: <BarChart2 className="size-4" />,
      title: t('kpi.aov'),
      value: current.completedOrders > 0 ? formatCurrency(current.aov) : '$0',
      trend: aovTrend,
    },
    {
      key: 'completionRate',
      icon: <Percent className="size-4" />,
      title: t('kpi.completionRate'),
      value: `${formatNumber(current.completionRate, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`,
      trend: rateTrend,
    },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => {
        const trendColor =
          card.trend.positive === null
            ? 'text-muted-foreground'
            : card.trend.positive
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-destructive';

        return (
          <BaseCard key={card.key} rounded="md" size="sm" padding="none" grainy>
            <div className="flex items-center gap-3 px-3 py-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                {card.icon}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <Text size="xs" className="truncate">{card.title}</Text>
                <Text size="base" className="truncate font-semibold tabular-nums leading-tight">{card.value}</Text>
                <span className={`truncate text-[10px] ${trendColor}`}>
                  {card.trend.label}{' '}
                  <span className="text-muted-foreground">{t('kpi.vsLastPeriod')}</span>
                </span>
              </div>
            </div>
          </BaseCard>
        );
      })}
    </div>
  );
}
