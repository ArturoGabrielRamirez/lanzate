/**
 * Has Undeclared Stock Data Function
 *
 * True when, for some variant × branch of the product, stock and its lots
 * don't match (getStockLotGapsData). Stock without lots behind it would be
 * "undeclared" once expiry tracking is on — sales take it as good units and
 * lots drift (M9) — and lots without stock are units the system no longer has.
 *
 * Before A10 (sales-full-audit-2026-10-28.md) a combination counted as
 * declared if it had ANY lot, even one at 0, and only checked whether lots
 * existed, not whether they added up: stock 10 with a lot of 3 passed.
 *
 * Shared by enableExpiryTrackingService (standalone "activar" action) and
 * updateFullProductData's defense-in-depth guard (wizard, admin detail toggle,
 * empty-state "Activar" CTA — all of which write tracksExpiry through the
 * same generic update path without going through that service).
 *
 * It is the guard, not the way out: a product with gaps is activated by loading
 * its initial lots (activateExpiryWithLotsService), which reads the gaps itself
 * under lock (getStockLotGapsData).
 */

import type { PrismaTransactionClient } from '@/features/global/types';
import { getStockLotGapsData } from '@/features/product-expiry/data/get-stock-lot-gaps.data';

export async function hasUndeclaredStockData(
    productId: string,
    tx?: PrismaTransactionClient,
): Promise<boolean> {
    return (await getStockLotGapsData({ productIds: [productId] }, tx)).length > 0;
}
