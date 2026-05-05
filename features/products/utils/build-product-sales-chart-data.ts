import { PRODUCT_SALES_CHART_DAYS_ES } from "@/features/products/constants";
import type { DaySales } from "@/features/products/types/product-sales.types";

export function buildProductSalesChartData(data: DaySales[]) {
  const isEmpty = data.every((d) => d.revenue === 0);
  const maxRevenue = isEmpty ? 1 : Math.max(...data.map((d) => d.revenue), 1);
  const chartData = data.map((d) => ({
    ...d,
    day: PRODUCT_SALES_CHART_DAYS_ES[new Date(`${d.date}T12:00:00`).getDay()] ?? "",
  }));

  return {
    chartData,
    isEmpty,
    maxRevenue,
  };
}
