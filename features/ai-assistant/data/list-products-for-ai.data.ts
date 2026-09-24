/**
 * List Products For AI Data Function
 *
 * Fetches up to 50 active products for a given store, returning only the
 * fields needed by the Lanzatito AI assistant read tool.
 * Includes the minimum variant price and total inventory quantity across
 * all branches.
 *
 * @param storeId - The store to fetch products from
 * @returns Array of simplified product objects (name, price, stock, category)
 */
import { prisma } from '@/lib/prisma';

export interface AiProductItem {
  id: string;
  name: string;
  price: number | null;
  stock: number;
  category: string | null;
}

export async function listProductsForAiData(
  storeId: string
): Promise<AiProductItem[]> {
  const products = await prisma.product.findMany({
    where: {
      storeId,
      status: 'ACTIVE',
    },
    select: {
      id: true,
      name: true,
      brand: true,
      variants: {
        select: {
          price: true,
          inventory: {
            select: {
              quantity: true,
            },
          },
        },
      },
    },
    take: 50,
    orderBy: { createdAt: 'desc' },
  });

  return products.map((product) => {
    // Derive minimum price across all variants
    const prices = product.variants.map((v) => v.price.toNumber());
    const price = prices.length > 0 ? Math.min(...prices) : null;

    // Sum total inventory quantity across all variant inventories
    const stock = product.variants.reduce((total, variant) => {
      const variantStock = variant.inventory.reduce(
        (sum, inv) => sum + inv.quantity,
        0
      );
      return total + variantStock;
    }, 0);

    return {
      id: product.id,
      name: product.name,
      price,
      stock,
      category: product.brand ?? null,
    };
  });
}
