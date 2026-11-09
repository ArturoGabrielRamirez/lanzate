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


import { tool } from 'ai';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { LIST_PRODUCTS_UNFILTERED_CAP } from '@/features/ai-assistant/constants/ai-assistant.constants';
import { createProductFromAiData } from '@/features/ai-assistant/data/create-product-from-ai.data';
import { getStatsForAiData } from '@/features/ai-assistant/data/get-stats-for-ai.data';
import { listBranchesForAiData } from '@/features/ai-assistant/data/list-branches-for-ai.data';
import { listProductsForAiData } from '@/features/ai-assistant/data/list-products-for-ai.data';
import { updateProductFromAiData } from '@/features/ai-assistant/data/update-product-from-ai.data';
import { createProductSchema, editProductSchema, listProductsSchema } from '@/features/ai-assistant/schemas/ai-tools.schema';
import type { NaviAccessContext } from '@/features/ai-assistant/types/ai-assistant.types';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';

/**
 * Factory function that builds the read-only AI tools for a specific store.
 * The storeId is captured in the closure so tools can never be called for a
 * different store than the one the authenticated user belongs to.
 *
 * @param storeId - The authenticated user's active store ID
 * @returns Record of tool definitions ready to pass to `streamText`
 */
// Callback invoked inside each tool's execute so the route handler can
// capture the result for DB storage without relying on SDK-version-specific
// onStepFinish behaviour (which proved unreliable with AI SDK v6 + Gemini).
export type ToolResultCallback = (toolName: string, content: string) => void;

export function buildReadTools(storeId: string, accessContext: NaviAccessContext, onResult?: ToolResultCallback) {
  return {
    /**
     * Lists up to 50 active products for the current store.
     * Returns product name, price (min variant price), total stock, and category.
     * Unfiltered calls are capped at LIST_PRODUCTS_UNFILTERED_CAP items to
     * keep tool output size predictable — filtered calls return all matches.
     */
    list_products: tool({
      description:
        'Lists active products in the store. Pass `name_filter` to search by product name (case-insensitive partial match) — use it when the user mentions a specific product name so you only see the relevant matches. Omit it to get all products. Returns a preformatted text list.',
      inputSchema: listProductsSchema,
      execute: async ({ name_filter }: z.infer<typeof listProductsSchema>) => {
        const items = await listProductsForAiData(storeId);
        const filtered = name_filter
          ? items.filter((p) =>
              p.name.toLowerCase().includes(name_filter.toLowerCase())
            )
          : items;
        if (filtered.length === 0) {
          const result = name_filter
            ? `No encontré productos que coincidan con "${name_filter}".`
            : 'Esta tienda no tiene productos activos cargados.';
          onResult?.('list_products', result);
          return result;
        }

        // For unfiltered calls, cap the displayed list at LIST_PRODUCTS_UNFILTERED_CAP
        // to prevent excessively large tool outputs. Filtered calls always return
        // all matches so the model can act on any search result.
        const displayed = name_filter ? filtered : filtered.slice(0, LIST_PRODUCTS_UNFILTERED_CAP);

        const lines = displayed.map((p, i) => {
          const price = p.price !== null ? `$${p.price}` : 'sin precio definido';
          const cat = p.category ? ` [${p.category}]` : '';
          return `${i + 1}. ${p.name}${cat} — ${price} — stock: ${p.stock} unidades — productId: "${p.id}"`;
        });
        const label = name_filter
          ? `Productos que coinciden con "${name_filter}" (${filtered.length}):`
          : `Productos activos (${filtered.length}):`;
        // Single match with a name_filter → tell the model to proceed directly.
        // Multiple matches with same name → ask user to disambiguate by number.
        let suffix = '';
        if (name_filter !== undefined && filtered.length === 1) {
          suffix = '\n\nProducto único encontrado. Usá el productId de arriba y llamá directamente a edit_product sin pedir confirmación al usuario.';
        } else if (
          name_filter !== undefined &&
          filtered.length > 1 &&
          new Set(filtered.map((p) => p.name.toLowerCase())).size === 1
        ) {
          suffix = '\n\n¿Con cuál número querés continuar?';
        }

        // Append a truncation notice when the unfiltered list was capped.
        const truncationNotice =
          !name_filter && filtered.length > LIST_PRODUCTS_UNFILTERED_CAP
            ? `\n...y ${filtered.length - LIST_PRODUCTS_UNFILTERED_CAP} productos más no se muestran. Usá name_filter para buscar uno específico.`
            : '';

        const result = `${label}\n${lines.join('\n')}${suffix}${truncationNotice}`;
        onResult?.('list_products', result);
        return result;
      },
    }),

    /**
     * Lists all branches (physical locations) for the current store.
     * Returns branch name, address, and whether it is the main branch.
     */
    list_branches: tool({
      description:
        'Lists all branches (physical locations) of the store. Returns a preformatted text list — use it directly in your response to the user.',
      inputSchema: z.object({}),
      execute: async (_input: Record<string, never>) => {
        const branches = await listBranchesForAiData(storeId);
        if (branches.length === 0) {
          const result = 'Esta tienda no tiene sucursales registradas.';
          onResult?.('list_branches', result);
          return result;
        }
        const lines = branches.map((b, i) => {
          const main = b.isMain ? ' (sucursal principal)' : '';
          const addr = b.address ?? 'sin dirección registrada';
          return `${i + 1}. ${b.name}${main} — ${addr} — branchId: "${b.id}"`;
        });
        const result = `Sucursales (${branches.length}):\n${lines.join('\n')}`;
        onResult?.('list_branches', result);
        return result;
      },
    }),

    /**
     * Returns key business statistics for the current store:
     * revenue and order count for the last 30 days, top products by units sold,
     * and revenue percentage change vs the prior 30-day period.
     */
    get_stats: tool({
      description:
        'Returns store statistics for the last 30 days. Returns a preformatted text summary — use it directly in your response to the user.',
      inputSchema: z.object({}),
      execute: async (_input: Record<string, never>) => {
        if (!accessContext.isOwner && !accessContext.permissions.can_view_reports) {
          const result = 'Sin permiso: el empleado no tiene habilitado "ver estadísticas". Este permiso es configurable — puede solicitarle al dueño que se lo active desde la configuración de empleados.';
          onResult?.('get_stats', result);
          return result;
        }
        const s = await getStatsForAiData(storeId);
        const change =
          s.revenueChangePercent !== null
            ? `${s.revenueChangePercent >= 0 ? '+' : ''}${s.revenueChangePercent}% vs los 30 días anteriores`
            : 'sin datos del período anterior';
        const topList =
          s.topProducts.length > 0
            ? s.topProducts
                .map((p, i) => `  ${i + 1}. ${p.name} — ${p.unitsSold} unidades vendidas`)
                .join('\n')
            : '  Sin ventas registradas en este período';
        const result = `Estadísticas de los últimos 30 días:
- Ingresos: $${s.revenueLast30Days.toFixed(2)}
- Pedidos: ${s.orderCountLast30Days}
- Variación de ingresos: ${change}
- Productos más vendidos:\n${topList}`;
        onResult?.('get_stats', result);
        return result;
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
 * @param userId - The authenticated user's DB id, used to attribute the
 *   ActivityLog entry written on every successful create/edit
 *   (docs/inventory-stock-write.md hallazgo 4 — AI writes left no audit trail)
 * @returns Record of write tool definitions ready to merge with read tools
 */
export function buildWriteTools(storeId: string, userId: string, accessContext: NaviAccessContext, onResult?: ToolResultCallback) {
  return {
    /**
     * Creates a new product in the store with a default variant and inventory.
     * Returns the created product data plus an artifact marker for the UI.
     */
    create_product: tool({
      description:
        'Creates a new product in the store. After the tool returns, use the `summary` field verbatim as your response to the user.',
      inputSchema: createProductSchema,
      execute: async ({ name, price, stock, category, description, branchId }: z.infer<typeof createProductSchema>) => {
        if (!accessContext.isOwner && !accessContext.permissions.can_create_products) {
          const summary = 'Sin permiso: el empleado no tiene habilitado "crear productos". Este permiso es configurable — puede solicitarle al dueño que se lo active desde la configuración de empleados.';
          onResult?.('create_product', summary);
          return { success: false as const, error: 'Sin permiso', summary };
        }
        try {
          // The stock goes to ONE branch. With several, and stock to load, the owner says which: asking is the
          // answer of the tool, so the model repeats it as is and calls again with the branch chosen
          const branches = stock > 0 ? await listBranchesForAiData(storeId) : [];
          if (branches.length > 1 && !branchId) {
            const names = branches.map((b) => (b.isMain ? `${b.name} (principal)` : b.name)).join(', ');
            const summary = `Tu tienda tiene ${branches.length} sucursales: ${names}. ¿En cuál cargo las ${stock} unidades de stock de "${name}"?`;
            onResult?.('create_product', summary);
            return {
              success: false as const,
              needsBranch: true as const,
              branches: branches.map(({ id, name: branchName, isMain }) => ({ id, name: branchName, isMain })),
              summary,
            };
          }
          const chosenBranch = branchId ? branches.find((b) => b.id === branchId) : undefined;
          if (branchId && stock > 0 && !chosenBranch) {
            const summary = `No encontré esa sucursal en tu tienda, así que no creé el producto "${name}". ¿En cuál de tus sucursales cargo el stock?`;
            onResult?.('create_product', summary);
            return { success: false as const, error: 'Sucursal no encontrada', summary };
          }

          const product = await createProductFromAiData({
            storeId,
            name,
            price,
            stock,
            category,
            description,
            branchId: stock > 0 ? chosenBranch?.id : undefined,
          });

          fireLog({
            userId,
            storeId,
            action: ACTIVITY_ACTIONS.PRODUCT_CREATED,
            entityType: ENTITY_TYPES.PRODUCT,
            entityId: product.id,
            detail: { key: 'byNavi' },
            metadata: { source: 'navi' },
          });

          revalidatePath('/[locale]/(private)/stores', 'layout');

          const cat = category ? ` (${category})` : '';
          // With several branches, say where the stock went
          const where = chosenBranch ? ` en ${chosenBranch.name}` : '';
          const summary = `¡Listo! Creé el producto "${name}"${cat} con precio ${price} y ${stock} unidades de stock inicial${where}. Ya aparece en tu catálogo.`;
          onResult?.('create_product', summary);
          return {
            success: true as const,
            product,
            artifact: 'product_card' as const,
            summary,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error desconocido.';
          const summary = `No pude crear el producto "${name}". Error: ${msg}`;
          onResult?.('create_product', summary);
          return {
            success: false as const,
            error: msg,
            summary,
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
        'Edits an existing product by productId. Only the fields you provide will be updated. After the tool returns, use the `summary` field verbatim as your response to the user.',
      inputSchema: editProductSchema,
      execute: async ({ productId, name, price, stock, category, description }: z.infer<typeof editProductSchema>) => {
        if (!accessContext.isOwner && !accessContext.permissions.can_update_products) {
          const summary = 'Sin permiso: el empleado no tiene habilitado "editar productos". Este permiso es configurable — puede solicitarle al dueño que se lo active desde la configuración de empleados.';
          onResult?.('edit_product', summary);
          return { success: false as const, error: 'Sin permiso', summary };
        }
        // Stock is gated by its own dedicated permission, same as the dashboard's
        // inventory adjustment action — can_update_products alone must not be
        // enough to change quantity (docs/inventory-stock-write.md hallazgo 2).
        if (stock !== undefined && !accessContext.isOwner && !accessContext.permissions.can_manage_stock) {
          const summary = 'Sin permiso: el empleado no tiene habilitado "gestionar stock". Puedo actualizar el resto de los datos del producto, pero no la cantidad. Puede solicitarle al dueño que active ese permiso desde la configuración de empleados.';
          onResult?.('edit_product', summary);
          return { success: false as const, error: 'Sin permiso', summary };
        }
        // Guard: productId can arrive as undefined if the model omits it despite
        // the required Zod schema (AI SDK v6 may pass unvalidated raw params).
        if (!productId || typeof productId !== 'string') {
          const summary = 'Para editar un producto necesito su productId. Buscalo en la lista de productos y pasá el valor exacto del campo productId.';
          onResult?.('edit_product', summary);
          return { success: false as const, error: 'productId requerido', summary };
        }
        try {
          const product = await updateProductFromAiData({
            storeId,
            productId,
            name,
            price,
            stock,
            category,
            description,
          });

          fireLog({
            userId,
            storeId,
            action: ACTIVITY_ACTIONS.PRODUCT_UPDATED,
            entityType: ENTITY_TYPES.PRODUCT,
            entityId: product.id,
            detail: { key: 'byNavi' },
            metadata: { source: 'navi' },
          });

          if (stock !== undefined) {
            // entityType PRODUCT (not VARIANT, unlike the dashboard's
            // updateInventoryAction) — updateProductFromAiData resolves the
            // variant/inventory row internally and never surfaces a variantId
            // here, so logging against the product keeps entityId accurate.
            fireLog({
              userId,
              storeId,
              action: ACTIVITY_ACTIONS.INVENTORY_UPDATED,
              entityType: ENTITY_TYPES.PRODUCT,
              entityId: product.id,
              detail: { key: 'inventorySet', params: { quantity: stock } },
              metadata: { quantity: stock, source: 'navi' },
            });
          }

          revalidatePath('/[locale]/(private)/stores', 'layout');

          const changes: string[] = [];
          if (name !== undefined) changes.push(`nombre: "${name}"`);
          if (price !== undefined) changes.push(`precio: $${price}`);
          if (stock !== undefined) changes.push(`stock: ${stock} unidades`);
          if (category !== undefined) changes.push(`categoría: ${category}`);
          if (description !== undefined) changes.push(`descripción actualizada`);
          const changeText = changes.length > 0 ? changes.join(', ') : 'datos actualizados';
          const summary = `¡Listo! Actualicé el producto "${product.name}" — ${changeText}. Los cambios ya están en tu catálogo.`;
          onResult?.('edit_product', summary);
          return {
            success: true as const,
            product,
            artifact: 'product_card' as const,
            summary,
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Error desconocido.';
          const summary = `No pude editar el producto. Error: ${msg}`;
          onResult?.('edit_product', summary);
          return {
            success: false as const,
            error: msg,
            summary,
          };
        }
      },
    }),
  };
}
