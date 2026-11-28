import { AlertTriangle, DollarSign, Package, XCircle } from 'lucide-react';

import type { StatTileProps } from '@/features/global/types/stat-tile.types';
import type { Translate } from '@/features/global/types/translate.types';
import { formatCurrency } from '@/features/global/utils/format-currency';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_SUMMARY_MESSAGES } from '@/features/products/constants';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';

/**
 * The tiles of the product details card: total stock, low stock, out of stock and the value of the
 * stock at sale price (price times units of every variant that counts its stock). Orange, amber and
 * red when there is some stock, low stock or out of stock; the last two are muted at 0. The count of
 * branches, the price and the variants are not here: the summary card already shows them. `t` is the
 * root translator.
 */
export function buildProductStockTiles(product: AdminProductDetail, t: Translate): StatTileProps[] {
  const stockValue = product.variants
    .filter((variant) => variant.isStockTracked)
    .reduce((sum, variant) => sum + variant.price * variant.totalStock, 0);

  return [
    {
      icon: <Package className="size-3.5" />,
      label: t(PRODUCT_SUMMARY_MESSAGES.TILE_TOTAL_STOCK),
      value: product.hasTrackedStock ? product.totalStock : t(INVENTORY_STATUS_MESSAGES.UNLIMITED),
      tooltip: t(PRODUCT_SUMMARY_MESSAGES.TILE_TOTAL_STOCK_TOOLTIP),
      tone: product.hasTrackedStock && product.totalStock > 0 ? 'primary' : undefined,
    },
    {
      icon: <AlertTriangle className="size-3.5" />,
      label: t(PRODUCT_SUMMARY_MESSAGES.TILE_LOW_STOCK),
      value: product.lowStockVariantCount,
      tooltip: t(PRODUCT_SUMMARY_MESSAGES.TILE_LOW_STOCK_TOOLTIP),
      tone: product.lowStockVariantCount > 0 ? 'warning' : undefined,
      dimmed: product.lowStockVariantCount === 0 || undefined,
    },
    {
      icon: <XCircle className="size-3.5" />,
      label: t(PRODUCT_SUMMARY_MESSAGES.TILE_NO_STOCK),
      value: product.outOfStockVariantCount,
      tooltip: t(PRODUCT_SUMMARY_MESSAGES.TILE_NO_STOCK_TOOLTIP),
      tone: product.outOfStockVariantCount > 0 ? 'destructive' : undefined,
      dimmed: product.outOfStockVariantCount === 0 || undefined,
    },
    {
      icon: <DollarSign className="size-3.5" />,
      label: t(PRODUCT_SUMMARY_MESSAGES.TILE_STOCK_VALUE),
      value: product.hasTrackedStock ? formatCurrency(stockValue).replace(/,00$/, '') : '—',
      tooltip: t(PRODUCT_SUMMARY_MESSAGES.TILE_STOCK_VALUE_TOOLTIP),
    },
  ];
}
