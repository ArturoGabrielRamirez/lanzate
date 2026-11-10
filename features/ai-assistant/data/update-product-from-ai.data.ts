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
 * - If a stock change is requested but the product's variant has inventory
 *   rows in more than one branch, the whole update is rejected (not applied
 *   partially) — the assistant has no branch-selection concept, so guessing
 *   which branch to overwrite is unsafe (docs/inventory-stock-write.md
 *   hallazgo 3).
 * - If a stock change is requested on a product with `tracksExpiry: true`,
 *   the whole update is rejected — stock for those products must only move
 *   through ProductBatch (create-batch.service.ts), never a direct
 *   VariantInventory write, same rule the dashboard's updateInventoryService
 *   now enforces server-side (docs/inventory-stock-write.md hallazgo 5).
 * - Queries are split (not nested) to avoid potential Prisma adapter issues
 *   with deeply nested includes containing `take`/`orderBy` modifiers.
 *
 * @param input - Fields to update (all optional except storeId and productId)
 * @returns Flat `AiProductData` reflecting the post-update state
 */

import type { AiProductData, UpdateProductFromAiInput } from '@/features/ai-assistant/types/ai-assistant.types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { NAVI_STOCK_ADJUSTMENT_NOTE } from '@/features/products/constants/product-inventory-adjust.constants';
import { adjustInventoryService } from '@/features/products/services/adjust-inventory.service';
import { prisma } from '@/lib/prisma';

export async function updateProductFromAiData(
  input: UpdateProductFromAiInput
): Promise<AiProductData> {
  // Step 1: Fetch base product fields for ownership verification
  const existing = await prisma.product.findUnique({
    where: { id: input.productId, deletedAt: null },
    select: {
      id: true,
      name: true,
      brand: true,
      storeId: true,
      tracksExpiry: true,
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

  // Step 1.4: Reject upfront if a stock change is requested on a product
  // with tracksExpiry — its stock must only move through ProductBatch, and
  // the assistant has no concept of batches/expiry dates
  // (docs/inventory-stock-write.md hallazgo 5).
  if (input.stock !== undefined && existing.tracksExpiry) {
    throw new Error(
      'Este producto tiene control de vencimientos activado — el stock se gestiona mediante lotes, no se puede editar directamente. Ajustalo desde Operaciones → Vencimientos en el dashboard.'
    );
  }

  // Step 1.5: When a stock change is requested, reject upfront (before any
  // write) if the product has inventory rows in more than one branch — the
  // AI assistant has no concept of branch selection, so silently picking
  // "whichever row was created first" would overwrite a branch the user
  // never chose or saw (docs/inventory-stock-write.md hallazgo 3). Checking
  // before Step 2's product-field update avoids a partial write: the whole
  // edit fails clean instead of applying name/price/category changes while
  // rejecting only the stock part.
  if (input.stock !== undefined) {
    const variantForStock = await prisma.productVariant.findFirst({
      where: { productId: input.productId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });

    if (variantForStock) {
      const inventoryRowCount = await prisma.variantInventory.count({
        where: { variantId: variantForStock.id },
      });

      if (inventoryRowCount > 1) {
        throw new Error(
          'Este producto tiene stock registrado en más de una sucursal. Para evitar pisar la cantidad equivocada, ajustá el stock desde el panel de inventario del dashboard, donde podés elegir la sucursal.'
        );
      }
    }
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
    where: { productId: input.productId, deletedAt: null },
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
      select: { branchId: true, quantity: true },
    });

    if (firstInventory) {
      currentStock = firstInventory.quantity;
      const delta = input.stock !== undefined ? input.stock - firstInventory.quantity : 0;
      if (delta !== 0) {
        // Same path as "Ajustar stock": row lock, reservation floor and a
        // MANUAL_ADJUSTMENT movement — no stock write without history
        // (sales-full-audit-2026-10-28.md, C5)
        try {
          await adjustInventoryService(
            {
              variantId: firstVariant.id,
              branchId: firstInventory.branchId,
              delta,
              reason: 'COUNT_CORRECTION',
              note: NAVI_STOCK_ADJUSTMENT_NOTE,
            },
            input.storeId,
            null
          );
        } catch (error) {
          if (error instanceof Error && error.message === PRODUCT_ERROR_MESSAGES.STOCK_BELOW_RESERVED) {
            throw new Error(
              'No puedo bajar el stock por debajo de lo que tienen apartado los pedidos online sin cobrar. Ajustalo desde el dashboard, donde ves lo apartado por sucursal.'
            );
          }
          if (error instanceof Error && error.message === PRODUCT_ERROR_MESSAGES.STOCK_NOT_TRACKED) {
            throw new Error('Este producto tiene stock ilimitado: no lleva una cantidad que se pueda cambiar.');
          }
          throw error;
        }
        currentStock = input.stock!;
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
