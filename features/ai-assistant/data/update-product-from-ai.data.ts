/**
 * Update Product From AI Data Function
 *
 * Applies partial updates to an existing product and its default variant on
 * behalf of the Lanzatito AI assistant.
 *
 * Authorization: the product must belong to the supplied `storeId`. An error
 * is thrown (not swallowed) so the write tool can return a structured error
 * response to the AI model.
 *
 * Design decisions:
 * - `category` maps to Product.brand (same convention as the read/create tools).
 * - Only the first variant's price and the first inventory entry's quantity are
 *   updated. For products with multiple variants this is intentional — the AI
 *   assistant is designed for single-variant "simple" products.
 * - Queries are split (not nested) to avoid potential Prisma adapter issues
 *   with deeply nested includes containing `take`/`orderBy` modifiers.
 *
 * @param input - Fields to update (all optional except storeId and productId)
 * @returns Flat `AiProductData` reflecting the post-update state
 */

import { prisma } from '@/lib/prisma';

import type { AiProductData } from '@/features/ai-assistant/types/ai-assistant.types';

export interface UpdateProductFromAiInput {
  storeId: string;
  productId: string;
  name?: string;
  price?: number;
  stock?: number;
  category?: string;
  description?: string;
}

export async function updateProductFromAiData(
  input: UpdateProductFromAiInput
): Promise<AiProductData> {
  // Step 1: Fetch base product fields for ownership verification
  const existing = await prisma.product.findUnique({
    where: { id: input.productId },
    select: {
      id: true,
      name: true,
      brand: true,
      storeId: true,
    },
  });

  if (!existing) {
    throw new Error(`Product "${input.productId}" not found.`);
  }

  if (existing.storeId !== input.storeId) {
    throw new Error(
      `Product "${input.productId}" does not belong to store "${input.storeId}".`
    );
  }

  // Step 2: Update product fields when provided
  const productUpdates: Record<string, string | null | undefined> = {};
  if (input.name !== undefined) productUpdates.name = input.name;
  if (input.description !== undefined) productUpdates.description = input.description;
  if (input.category !== undefined) productUpdates.brand = input.category;

  let updatedName = existing.name;
  let updatedCategory = existing.brand ?? undefined;

  if (Object.keys(productUpdates).length > 0) {
    const updated = await prisma.product.update({
      where: { id: input.productId },
      data: productUpdates,
      select: { name: true, brand: true },
    });
    updatedName = updated.name;
    updatedCategory = updated.brand ?? undefined;
  }

  // Step 3: Fetch the first variant (separate query to avoid nested include issues)
  const firstVariant = await prisma.productVariant.findFirst({
    where: { productId: input.productId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, price: true },
  });

  // Step 4: Update variant price when provided
  if (firstVariant && input.price !== undefined) {
    await prisma.productVariant.update({
      where: { id: firstVariant.id },
      data: { price: input.price },
    });
  }

  // Step 5: Update inventory quantity when provided
  let currentStock = 0;
  if (firstVariant) {
    const firstInventory = await prisma.variantInventory.findFirst({
      where: { variantId: firstVariant.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, quantity: true },
    });

    if (firstInventory) {
      currentStock = firstInventory.quantity;
      if (input.stock !== undefined) {
        await prisma.variantInventory.update({
          where: { id: firstInventory.id },
          data: { quantity: input.stock },
        });
        currentStock = input.stock;
      }
    }
  }

  return {
    id: input.productId,
    name: input.name ?? updatedName,
    price:
      input.price !== undefined
        ? input.price
        : firstVariant
          ? Number(firstVariant.price)
          : 0,
    stock: input.stock !== undefined ? input.stock : currentStock,
    category: input.category !== undefined ? input.category : updatedCategory,
  };
}
