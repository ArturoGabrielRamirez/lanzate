/**
 * Create Product From AI Data Function
 *
 * Creates a new product with a default variant and inventory entry on behalf of
 * the Lanzatito AI assistant. Wraps the core product-creation logic in a
 * transaction so the product, variant, and inventory are always consistent.
 *
 * Design decisions:
 * - `category` maps to the Product.brand field (same convention used by
 *   `listProductsForAiData` when surfacing products to the AI).
 * - `status` is set to ACTIVE so the product appears immediately.
 * - A default variant named by a generated SKU is created; the variant has no
 *   attribute values (single-variant product).
 * - Inventory is created for the store's main branch (or first branch if no
 *   main branch exists). If the store has no branches yet, inventory is skipped
 *   rather than blocking product creation.
 *
 * @param input - Minimal product data provided by the AI tool call
 * @returns A flat `AiProductData` object ready for the tool result payload
 */

import { slugify } from '@/features/global/utils/slugify';
import { LOW_STOCK_DEFAULT_THRESHOLD } from '@/features/products/constants';
import { prisma } from '@/lib/prisma';

import type { AiProductData } from '@/features/ai-assistant/types/ai-assistant.types';

export interface CreateProductFromAiInput {
  storeId: string;
  name: string;
  price: number;
  stock: number;
  category?: string;
  description?: string;
}

export async function createProductFromAiData(
  input: CreateProductFromAiInput
): Promise<AiProductData> {
  // Generate a unique slug by appending a short timestamp suffix
  const baseSlug = slugify(input.name);
  const slug = `${baseSlug}-${Date.now()}`;

  // Generate a unique SKU for the default variant
  const sku = `AI-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

  const result = await prisma.$transaction(async (tx) => {
    // 1. Create the base product record
    const product = await tx.product.create({
      data: {
        name: input.name,
        slug,
        storeId: input.storeId,
        status: 'ACTIVE',
        description: input.description ?? null,
        // category is stored in the brand field — mirrors listProductsForAiData
        brand: input.category ?? null,
        trackInventory: true,
      },
    });

    // 2. Create a default single variant
    const variant = await tx.productVariant.create({
      data: {
        productId: product.id,
        sku,
        price: input.price,
      },
    });

    // 3. Find the main branch (or first branch) for inventory creation
    const branch = await tx.branch.findFirst({
      where: { storeId: input.storeId },
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    });

    let totalStock = 0;
    if (branch) {
      await tx.variantInventory.create({
        data: {
          variantId: variant.id,
          branchId: branch.id,
          quantity: input.stock,
          lowStockThreshold: LOW_STOCK_DEFAULT_THRESHOLD,
        },
      });
      totalStock = input.stock;
    }

    return { product, totalStock };
  });

  return {
    id: result.product.id,
    name: result.product.name,
    price: input.price,
    stock: result.totalStock,
    category: input.category,
  };
}
