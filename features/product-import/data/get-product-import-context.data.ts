import { prisma } from '@/lib/prisma';

/**
 * Everything of a store the import preview compares the file against: SKUs, slugs and names.
 * A variant archived or deleted frees its SKU (it is rewritten), so every row's `sku` is a live one.
 * Names skip archived products, like the duplicate-name hint of the product form.
 */
export async function getProductImportContextData(storeId: string): Promise<{
  skus: string[];
  slugs: string[];
  names: string[];
  productCount: number;
}> {
  const [variants, products] = await Promise.all([
    prisma.productVariant.findMany({ where: { storeId }, select: { sku: true } }),
    prisma.product.findMany({
      where: { storeId, deletedAt: null },
      select: { slug: true, name: true, status: true },
    }),
  ]);

  return {
    skus: variants.map((variant) => variant.sku),
    slugs: products.map((product) => product.slug),
    names: products.filter((product) => product.status !== 'ARCHIVED').map((product) => product.name),
    productCount: products.length,
  };
}
