/**
 * Analytics Chart Constants
 */

import type { ChartConfig } from '@/features/shadcn/components/ui/chart';

export const ANALYTICS_SALES_CHART_CONFIG = {
  revenue: {
    label: 'Ingresos',
    color: 'hsl(var(--chart-1))',
  },
} satisfies ChartConfig;
