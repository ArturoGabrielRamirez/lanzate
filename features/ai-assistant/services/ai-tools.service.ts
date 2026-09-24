/**
 * AI Tools Service
 *
 * Defines the read-only and write AI tools available to Lanzatito using the
 * Vercel AI SDK v4 `tool()` helper. Each tool uses a Zod parameter schema and
 * an `execute` function that calls the appropriate data layer function.
 *
 * The `storeId` is captured via closure from the Route Handler — it is NEVER
 * accepted as a user-provided parameter to prevent cross-store data access.
 *
 * Usage:
 *   const tools = { ...buildReadTools(storeId), ...buildWriteTools(storeId) };
 *   const result = await streamText({ ..., tools, maxSteps: 5 });
 */

import { revalidatePath } from 'next/cache';

import { tool } from 'ai';
import { z } from 'zod';

import { getStatsForAiData } from '@/features/ai-assistant/data/get-stats-for-ai.data';
import { listBranchesForAiData } from '@/features/ai-assistant/data/list-branches-for-ai.data';
import { listProductsForAiData } from '@/features/ai-assistant/data/list-products-for-ai.data';
import { createProductFromAiData } from '@/features/ai-assistant/data/create-product-from-ai.data';
import { updateProductFromAiData } from '@/features/ai-assistant/data/update-product-from-ai.data';

/**
 * Factory function that builds the read-only AI tools for a specific store.
 * The storeId is captured in the closure so tools can never be called for a
 * different store than the one the authenticated user belongs to.
 *
 * @param storeId - The authenticated user's active store ID
 * @returns Record of tool definitions ready to pass to `streamText`
 */
export function buildReadTools(storeId: string) {
  return {
    /**
     * Lists up to 50 active products for the current store.
     * Returns product name, price (min variant price), total stock, and category.
     */
    list_products: tool({
      description:
        'Lists the active products in the store with their names, prices, stock levels, and categories.',
      parameters: z.object({}),
      execute: async () => {
        return listProductsForAiData(storeId);
      },
    }),

    /**
     * Lists all branches (physical locations) for the current store.
     * Returns branch name, address, and whether it is the main branch.
     */
    list_branches: tool({
      description:
        'Lists all branches (physical locations) of the store with their names, addresses, and main-branch status.',
      parameters: z.object({}),
      execute: async () => {
        return listBranchesForAiData(storeId);
      },
    }),

    /**
     * Returns key business statistics for the current store:
     * revenue and order count for the last 30 days, top products by units sold,
     * and revenue percentage change vs the prior 30-day period.
     */
    get_stats: tool({
      description:
        'Returns store statistics: revenue last 30 days, order count, top products by sales volume, and revenue change vs the prior period.',
      parameters: z.object({}),
      execute: async () => {
        return getStatsForAiData(storeId);
      },
    }),
  };
}

/**
 * Factory function that builds the write AI tools for a specific store.
 * Write tools create or modify data in the database. The storeId is captured
 * in the closure to enforce store authorization — tools cannot write data
 * belonging to a different store.
 *
 * Each successful result includes an `artifact` field set to `'product_card'`.
 * The chat client detects this marker and renders a ProductCardArtifact below
 * the assistant message text.
 *
 * @param storeId - The authenticated user's active store ID
 * @returns Record of write tool definitions ready to merge with read tools
 */
export function buildWriteTools(storeId: string) {
  return {
    /**
     * Creates a new product in the store with a default variant and inventory.
     * Returns the created product data plus an artifact marker for the UI.
     */
    create_product: tool({
      description:
        'Creates a new product in the store with the given name, price, stock, and optional category and description. Returns the created product.',
      parameters: z.object({
        name: z.string().describe('The product name.'),
        price: z.number().positive().describe('The product price in the store currency.'),
        stock: z
          .number()
          .int()
          .nonnegative()
          .describe('Initial stock quantity.'),
        category: z
          .string()
          .optional()
          .describe('Optional product category or brand.'),
        description: z
          .string()
          .optional()
          .describe('Optional product description.'),
      }),
      execute: async (params: {
        name: string;
        price: number;
        stock: number;
        category?: string;
        description?: string;
      }) => {
        try {
          const product = await createProductFromAiData({
            storeId,
            name: params.name,
            price: params.price,
            stock: params.stock,
            category: params.category,
            description: params.description,
          });

          // Revalidate the stores layout so the products page reflects the new product
          revalidatePath('/[locale]/(private)/stores', 'layout');

          return {
            success: true as const,
            product,
            artifact: 'product_card' as const,
          };
        } catch (err) {
          return {
            success: false as const,
            error: err instanceof Error ? err.message : 'Failed to create product.',
          };
        }
      },
    }),

    /**
     * Edits an existing product in the store.
     * Only the provided fields are updated — omitted fields remain unchanged.
     * Returns the updated product data plus an artifact marker for the UI.
     */
    edit_product: tool({
      description:
        'Edits an existing product by productId. Only the fields you provide will be updated. Returns the updated product.',
      parameters: z.object({
        productId: z.string().describe('The ID of the product to edit.'),
        name: z.string().optional().describe('New product name.'),
        price: z
          .number()
          .positive()
          .optional()
          .describe('New product price.'),
        stock: z
          .number()
          .int()
          .nonnegative()
          .optional()
          .describe('New stock quantity.'),
        category: z
          .string()
          .optional()
          .describe('New product category or brand.'),
        description: z
          .string()
          .optional()
          .describe('New product description.'),
      }),
      execute: async (params: {
        productId: string;
        name?: string;
        price?: number;
        stock?: number;
        category?: string;
        description?: string;
      }) => {
        try {
          const product = await updateProductFromAiData({
            storeId,
            productId: params.productId,
            name: params.name,
            price: params.price,
            stock: params.stock,
            category: params.category,
            description: params.description,
          });

          // Revalidate the stores layout so the products page reflects the edit
          revalidatePath('/[locale]/(private)/stores', 'layout');

          return {
            success: true as const,
            product,
            artifact: 'product_card' as const,
          };
        } catch (err) {
          return {
            success: false as const,
            error: err instanceof Error ? err.message : 'Failed to edit product.',
          };
        }
      },
    }),
  };
}
