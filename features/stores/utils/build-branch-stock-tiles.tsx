import { Layers, Package, XCircle } from 'lucide-react';

import type { StatTileProps } from '@/features/global/types/stat-tile.types';
import type { Translate } from '@/features/global/types/translate.types';
import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';

/**
 * The tiles of the branch details card: products with stock (orange when there are any), low stock
 * (amber) and out of stock (red); the last two are muted at 0. `t` is the `store.branches` translator.
 */
export function buildBranchStockTiles(stockSummary: BranchStockSummaryData, t: Translate): StatTileProps[] {
  return [
    {
      label: t('detail.stockSummary.distinctProducts'),
      value: stockSummary.distinctProducts,
      icon: <Layers className="size-3.5" />,
      tone: stockSummary.distinctProducts > 0 ? 'primary' : undefined,
    },
    {
      label: t('detail.stockSummary.lowStockItems'),
      value: stockSummary.lowStockItems,
      icon: <Package className="size-3.5" />,
      tone: stockSummary.lowStockItems > 0 ? 'warning' : undefined,
      dimmed: stockSummary.lowStockItems === 0 || undefined,
    },
    {
      label: t('detail.stockSummary.outOfStockItems'),
      value: stockSummary.outOfStockItems,
      icon: <XCircle className="size-3.5" />,
      tone: stockSummary.outOfStockItems > 0 ? 'destructive' : undefined,
      dimmed: stockSummary.outOfStockItems === 0 || undefined,
    },
  ];
}
