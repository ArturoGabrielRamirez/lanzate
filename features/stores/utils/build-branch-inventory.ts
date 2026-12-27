import type { Translate } from '@/features/global/types/translate.types';
import { BRANCH_INVENTORY_TABLE_MAX_PRODUCTS } from '@/features/stores/constants';
import type {
  BranchInventoryRow,
  BranchInventoryView,
  BranchStockSummaryData,
  BranchTopProductItem,
} from '@/features/stores/types/branch-detail.types';

const statusOf = (product: BranchTopProductItem): BranchInventoryRow['status'] => {
  if (product.totalStock === 0) return 'OUT_OF_STOCK';
  return product.hasLowStock ? 'LOW_STOCK' : 'IN_STOCK';
};

/**
 * The "Stock" section of the branch details card. Up to BRANCH_INVENTORY_TABLE_MAX_PRODUCTS products
 * it lists them (`topProducts` come sorted by stock); with more it summarizes. `t` is the
 * `store.branches` translator.
 */
export function buildBranchInventory(
  stockSummary: BranchStockSummaryData,
  topProducts: BranchTopProductItem[],
  t: Translate,
): BranchInventoryView {
  if (stockSummary.distinctProducts <= BRANCH_INVENTORY_TABLE_MAX_PRODUCTS) {
    return {
      mode: 'table',
      rows: topProducts.map((product) => ({
        productId: product.productId,
        name: product.name,
        status: statusOf(product),
        units: product.totalStock,
      })),
    };
  }

  const toRestock = stockSummary.lowStockItems + stockSummary.outOfStockItems;
  const [top] = topProducts;

  return {
    mode: 'summary',
    items: [
      {
        key: 'totalUnits',
        label: t('detail.stockSummary.totalUnits'),
        value: `${stockSummary.totalUnits.toLocaleString('es-AR')} u.`,
      },
      ...(top
        ? [
            {
              key: 'topProduct' as const,
              label: t('detail.inventory.topProduct'),
              value: `${top.name} · ${top.totalStock.toLocaleString('es-AR')} u.`,
            },
          ]
        : []),
      toRestock > 0
        ? { key: 'stockState', label: t('detail.inventory.stockState'), value: t('detail.inventory.needsRestock', { count: toRestock }) }
        : { key: 'stockState', label: t('detail.inventory.stockState'), value: t('detail.inventory.allGood'), muted: true },
    ],
  };
}
