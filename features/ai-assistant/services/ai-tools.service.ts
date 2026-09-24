/**
 * AI Read Tools Service
 *
 * Defines the read-only AI tools available to Lanzatito using the Vercel AI SDK
 * v4 `tool()` helper. Each tool uses a Zod parameter schema and an `execute`
 * function that calls the appropriate data layer function.
 *
 * The `storeId` is captured via closure from the Route Handler — it is NEVER
 * accepted as a user-provided parameter to prevent cross-store data access.
 *
 * Usage:
 *   const tools = buildReadTools(storeId);
 *   const result = await streamText({ ..., tools, maxSteps: 5 });
 */

import { tool } from 'ai';
import { z } from 'zod';

import { getStatsForAiData } from '@/features/ai-assistant/data/get-stats-for-ai.data';
import { listBranchesForAiData } from '@/features/ai-assistant/data/list-branches-for-ai.data';
import { listProductsForAiData } from '@/features/ai-assistant/data/list-products-for-ai.data';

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
