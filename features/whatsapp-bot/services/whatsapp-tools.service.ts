/**
 * WhatsApp Read Tools Service
 *
 * Builds a customer-safe set of read-only AI tools for the WhatsApp bot.
 * Reuses the same data layer functions as the in-app assistant but:
 *   - Strips all internal IDs (productId, branchId) from output
 *   - Omits the get_stats tool (revenue data is private to the store owner)
 *   - Omits write tools (dangerous without authentication)
 *
 * The storeId is captured via closure to prevent cross-store data access.
 *
 * @param storeId - The store to query for tools
 * @returns Record of tool definitions ready to pass to generateText
 */

import { tool } from 'ai';
import type { ToolExecutionOptions } from 'ai';

import { listBranchesForAiData } from '@/features/ai-assistant/data/list-branches-for-ai.data';
import { listProductsForAiData } from '@/features/ai-assistant/data/list-products-for-ai.data';
import { listBranchesWhatsappSchema, listProductsWhatsappSchema } from '@/features/whatsapp-bot/schemas/whatsapp-tools.schema';

export function buildWhatsappReadTools(storeId: string) {
  return {
    /**
     * Lists active products in the store without exposing internal IDs.
     * Output is safe to send directly to customers.
     */
    list_products: tool({
      description:
        'Lists active products in the store. Pass `name_filter` to search by product name (case-insensitive partial match). Omit to get all products. Returns a preformatted text list.',
      parameters: listProductsWhatsappSchema,
      execute: async ({ name_filter }: { name_filter?: string }, _opts: ToolExecutionOptions) => {
        const items = await listProductsForAiData(storeId);
        const filtered = name_filter
          ? items.filter((p) =>
              p.name.toLowerCase().includes(name_filter.toLowerCase())
            )
          : items;

        if (filtered.length === 0) {
          return name_filter
            ? `No encontré productos que coincidan con "${name_filter}".`
            : 'Esta tienda no tiene productos activos cargados.';
        }

        // Customer-facing format: no productId exposed
        const lines = filtered.map((p, i) => {
          const price = p.price !== null ? `$${p.price}` : 'sin precio definido';
          const cat = p.category ? ` [${p.category}]` : '';
          return `${i + 1}. ${p.name}${cat} — ${price} — stock: ${p.stock} unidades`;
        });

        const label = name_filter
          ? `Productos que coinciden con "${name_filter}" (${filtered.length}):`
          : `Productos disponibles (${filtered.length}):`;

        return `${label}\n${lines.join('\n')}`;
      },
    }),

    /**
     * Lists all branches of the store without exposing internal IDs.
     */
    list_branches: tool({
      description:
        'Lists all branches (physical locations) of the store. Returns name, address, and main branch indicator.',
      parameters: listBranchesWhatsappSchema,
      execute: async (_input: Record<string, never>, _opts: ToolExecutionOptions) => {
        const branches = await listBranchesForAiData(storeId);

        if (branches.length === 0) {
          return 'Esta tienda no tiene sucursales registradas.';
        }

        // Customer-facing format: no branchId exposed
        const lines = branches.map((b, i) => {
          const main = b.isMain ? ' (sucursal principal)' : '';
          const addr = b.address ?? 'sin dirección registrada';
          return `${i + 1}. ${b.name}${main} — ${addr}`;
        });

        return `Sucursales (${branches.length}):\n${lines.join('\n')}`;
      },
    }),
  };
}
