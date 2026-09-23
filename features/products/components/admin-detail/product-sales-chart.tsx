"use client";

import { useLocale } from "next-intl";
import { Bar, BarChart, Cell } from "recharts";

import { formatCurrency } from "@/features/global/utils/format-currency";
import { PRODUCT_SALES_CHART_CONFIG } from "@/features/products/constants";
import type { ProductSalesChartProps } from "@/features/products/types/components";
import { buildProductSalesChartData } from "@/features/products/utils";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/features/shadcn/components/ui/chart";

export function ProductSalesChart({ data }: ProductSalesChartProps) {
  const locale = useLocale();
  const { chartData, isEmpty, maxRevenue } = buildProductSalesChartData(data, locale);

  return (
    <div className="flex flex-col gap-1">
      <ChartContainer
        config={PRODUCT_SALES_CHART_CONFIG}
        className="h-[72px] w-full"
      >
        <BarChart data={chartData} barCategoryGap="20%">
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
                  isEmpty ? 0.12 : 0.4 + 0.6 * (entry.revenue / maxRevenue)
                }
              />
            ))}
          </Bar>
          {!isEmpty && (
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  formatter={(value, _name, item) =>
                    `${formatCurrency(Number(value))} · ${item.payload.units} uds`
                  }
                  hideLabel={false}
                  labelKey="day"
                />
              }
            />
          )}
        </BarChart>
      </ChartContainer>
      <div className="flex justify-around">
        {chartData.map((d) => (
          <span
            key={d.date}
            className="text-[9px] text-muted-foreground text-center w-full"
          >
            {d.day}
          </span>
        ))}
      </div>
    </div>
  );
}
