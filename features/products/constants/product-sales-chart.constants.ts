import type { ChartConfig } from "@/features/shadcn/components/ui/chart";

export const PRODUCT_SALES_CHART_CONFIG = {
  revenue: {
    label: "Ventas",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

export const PRODUCT_SALES_CHART_DAYS_ES = [
  "Do",
  "Lu",
  "Ma",
  "Mié",
  "Ju",
  "Vi",
  "Sá",
] as const;
