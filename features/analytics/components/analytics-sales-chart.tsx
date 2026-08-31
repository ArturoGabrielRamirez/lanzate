"use client";

import { Bar, BarChart, Cell, XAxis } from "recharts";

import type { AnalyticsSalesChartProps } from "@/features/analytics/types";
import { ANALYTICS_SALES_CHART_CONFIG } from "@/features/analytics/constants/analytics-chart.constants";
import { formatCurrency } from "@/features/global/utils/format-currency";
import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/features/shadcn/components/ui/chart";
import { TrendingUp } from "lucide-react";

/**
 * Formats a bucket ISO string into a human-readable X-axis label.
 * - day: "Lu", "Ma", etc.
 * - week: "Sem 1" / "Ene W1"
 * - month: "Ene", "Feb", etc.
 */
function formatBucketLabel(bucketIso: string, granularity: 'day' | 'week' | 'month'): string {
  const date = new Date(bucketIso);

  if (granularity === 'day') {
    const DAYS = ['Do', 'Lu', 'Ma', 'Mié', 'Ju', 'Vi', 'Sá'];
    return DAYS[date.getUTCDay()] ?? '';
  }

  if (granularity === 'month') {
    const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return MONTHS[date.getUTCMonth()] ?? '';
  }

  // Week: "Sem N" from 1-based week number approximation
  const startOfYear = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((date.getTime() - startOfYear.getTime()) / 86400000 + 1) / 7);
  return `S${weekNum}`;
}

/**
 * Analytics Sales Chart
 *
 * Client component (Recharts requires it).
 * Follows the exact pattern from product-sales-chart.tsx:
 * - ChartContainer + BarChart + Cell for opacity-based highlighting
 * - isEmpty flag for zeroed-out display
 * - ChartTooltip with formatCurrency formatter
 */
export function AnalyticsSalesChart({ data, granularity }: AnalyticsSalesChartProps) {
  const isEmpty = data.length === 0 || data.every((d) => d.revenue === 0);
  const maxRevenue = isEmpty ? 1 : Math.max(...data.map((d) => d.revenue), 1);

  // When empty, render placeholder bars so the chart grid is still visible
  const chartData = isEmpty
    ? Array.from({ length: granularity === 'month' ? 12 : granularity === 'week' ? 12 : 7 }, (_, i) => ({
        bucket: `placeholder-${i}`,
        revenue: 0,
        label: '',
      }))
    : data.map((d) => ({
        ...d,
        label: formatBucketLabel(d.bucket, granularity),
      }));

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided>
      <BaseCardHeader
        icon={<TrendingUp className="size-4" />}
        title="Ventas en el tiempo"
      />
      <BaseCardContent>
        <div className="flex flex-col gap-1 p-4 pt-2">
          <ChartContainer
            config={ANALYTICS_SALES_CHART_CONFIG}
            className="h-[160px] w-full"
          >
            <BarChart data={chartData} barCategoryGap="20%">
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }}
              />
              <Bar
                dataKey="revenue"
                radius={[4, 4, 4, 4]}
                minPointSize={isEmpty ? 20 : 2}
              >
                {chartData.map((entry, index) => (
                  <Cell
                    key={index}
                    fill="var(--color-revenue)"
                    fillOpacity={
                      isEmpty
                        ? 0.1
                        : 0.4 + 0.6 * (entry.revenue / maxRevenue)
                    }
                  />
                ))}
              </Bar>
              {!isEmpty && (
                <ChartTooltip
                  cursor={false}
                  content={
                    <ChartTooltipContent
                      formatter={(value) => formatCurrency(Number(value))}
                      hideLabel={false}
                      labelKey="label"
                    />
                  }
                />
              )}
            </BarChart>
          </ChartContainer>
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
