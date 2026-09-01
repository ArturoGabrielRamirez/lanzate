/**
 * Analytics Constants
 */

import type { ChartConfig } from '@/features/shadcn/components/ui/chart';

export const ANALYTICS_SALES_CHART_CONFIG = {
  revenue: {
    label: 'Ingresos',
    color: 'var(--chart-1)',
  },
} satisfies ChartConfig;

export const ANALYTICS_PERIOD_PRESETS = ['7d', '30d', '90d', '1y', 'all', 'custom'] as const;

export const ANALYTICS_ALL_BRANCHES_VALUE = '__all__';

export const ANALYTICS_MS_PER_DAY = 1000 * 60 * 60 * 24;
