import type { DaySales } from "@/features/products/types/product-sales.types";

export function buildProductSalesChartData(data: DaySales[], locale: string) {
  const isEmpty = data.every((d) => d.revenue === 0);
  const maxRevenue = isEmpty ? 1 : Math.max(...data.map((d) => d.revenue), 1);
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const chartData = data.map((d) => ({
    ...d,
    day: fmt.format(new Date(`${d.date}T12:00:00`)),
  }));

  return {
    chartData,
    isEmpty,
    maxRevenue,
  };
}
