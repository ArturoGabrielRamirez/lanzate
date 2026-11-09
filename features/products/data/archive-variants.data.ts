import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';
import { ARCHIVED_SKU_SEPARATOR } from '@/features/products/constants/stock-adjustment.constants';

/**
 * Archives variants (`deletedAt`) and frees their SKU: `sku` is unique within
 * the store (sales-bajo-sku-per-store.md), so an archived variant used to keep
 * it taken forever — and once its product is deleted (hidden everywhere)
 * nobody could even see who held it. The SKU becomes `<sku>~del~<id>` (unique by the id) and the
 * original is kept in `deletedSku`, which is what screens show
 * (variantDisplaySku). Sales keep their own `variantSkuSnapshot`.
 *
 * - `{ variantIds }`: "Eliminar variante" on a variant with sales, or a variant
 *   removed from the edit form (archiveOrDeleteVariantData).
 * - `{ productId }`: "Eliminar producto" on a product with sales
 *   (archiveOrDeleteProductData) — every variant of the product, including one
 *   archived before SKUs were freed (its `deletedAt` is kept).
 *
 * Only touches rows whose SKU wasn't freed yet (`deleted_sku IS NULL`), so it
 * never rewrites twice. The caller already holds the variant locks and has
 * taken the stock to 0.
 */
export async function archiveVariantsData(
    tx: PrismaTransactionClient,
    target: { variantIds: string[] } | { productId: string },
): Promise<void> {
    const filter = 'productId' in target
        ? Prisma.sql`product_id = ${target.productId}`
        : target.variantIds.length > 0
            ? Prisma.sql`id IN (${Prisma.join(target.variantIds)})`
            : null;
    if (!filter) return;

    await tx.$executeRaw(Prisma.sql`
        UPDATE product_variants
        SET deleted_at = COALESCE(deleted_at, NOW()),
            deleted_sku = sku,
            sku = sku || ${ARCHIVED_SKU_SEPARATOR} || id,
            updated_at = NOW()
        WHERE ${filter} AND deleted_sku IS NULL
    `);
}
