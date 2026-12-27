import type { Translate } from '@/features/global/types/translate.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { PRODUCT_SUMMARY_MESSAGES } from '@/features/products/constants';
import type { ProductSalesRow, ProductSalesStats } from '@/features/products/types/product-sales.types';

/**
 * The rows under the sales chart of the product side card: units and revenue of this week and in
 * total. Without stats (no permission to see reports) there are none. `t` is the root translator.
 */
export function buildProductSalesRows(stats: ProductSalesStats | null, t: Translate): ProductSalesRow[] {
  if (!stats) return [];

  return [
    { key: 'weekUnits', label: t(PRODUCT_SUMMARY_MESSAGES.ROW_WEEK_UNITS), value: `${stats.totalUnits} u.`, muted: stats.totalUnits === 0 || undefined },
    { key: 'weekRevenue', label: t(PRODUCT_SUMMARY_MESSAGES.ROW_WEEK_REVENUE), value: formatCurrency(stats.totalRevenue), muted: stats.totalRevenue === 0 || undefined },
    { key: 'totalUnits', label: t(PRODUCT_SUMMARY_MESSAGES.ROW_TOTAL_UNITS), value: `${stats.lifetime.units} u.`, muted: stats.lifetime.units === 0 || undefined },
    { key: 'totalRevenue', label: t(PRODUCT_SUMMARY_MESSAGES.ROW_TOTAL_REVENUE), value: formatCurrency(stats.lifetime.revenue), muted: stats.lifetime.revenue === 0 || undefined },
  ];
}
