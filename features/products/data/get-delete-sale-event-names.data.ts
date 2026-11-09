import { prisma } from '@/lib/prisma';

/** What "Eliminar" is about to remove: a variant (not the last one) or a whole product. */
export type DeleteSaleEventNoticeTarget = { variantId: string } | { productId: string };

/**
 * Names of the store's campaigns (not archived) that deleting this variant or
 * product takes it out of — the delete dialog warns about them
 * (sales-bajo-variant-hard-delete-history.md, decision 2). Deleting removes
 * the target from its campaigns on both paths (a real delete in cascade, an
 * archive explicitly; archiveOrDeleteVariantData / archiveOrDeleteProductData).
 *
 * - Variant: only campaigns that picked that variant (`SaleEventVariant`). A
 *   campaign of the whole product keeps the product, so nothing changes there.
 * - Product: campaigns of the whole product (`SaleEventProduct`) or of any of
 *   its variants (`SaleEventVariant`).
 *
 * Scoped by `storeId` on the campaign: a target id of another store finds nothing.
 */
export async function getDeleteSaleEventNamesData(
  storeId: string,
  target: DeleteSaleEventNoticeTarget,
): Promise<string[]> {
  const events = await prisma.saleEvent.findMany({
    where: {
      storeId,
      status: { not: 'ARCHIVED' },
      OR: 'variantId' in target
        ? [{ saleEventVariants: { some: { variantId: target.variantId } } }]
        : [
            { saleEventProducts: { some: { productId: target.productId } } },
            { saleEventVariants: { some: { variant: { productId: target.productId } } } },
          ],
    },
    select: { name: true },
    orderBy: { name: 'asc' },
  });
  return events.map((event) => event.name);
}
