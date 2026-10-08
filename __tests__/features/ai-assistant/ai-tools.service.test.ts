/**
 * AI Tools Service Tests — FR-1: Tool Output Size Control
 *
 * These tests verify that the list_products tool correctly caps unfiltered
 * output at LIST_PRODUCTS_UNFILTERED_CAP (20) items and appends a truncation
 * notice, while filtered calls return all matching results regardless of count.
 *
 * Strategy: mock.module is set at module level with a closure over `mockProducts`
 * so each test can control the returned data by reassigning `mockProducts` without
 * needing to re-import or reset the cached module.
 */

import { describe, it, expect, mock } from 'bun:test';

// Mock next/cache before any import that transitively requires it.
// revalidatePath is a Next.js server-only API that is unavailable outside the
// Next.js runtime — without this mock the service module fails to load in tests.
mock.module('next/cache', () => ({
  revalidatePath: () => {},
}));

// Shared mutable products list — updated before each test so the mock closure
// returns the appropriate data without needing to re-import the cached module.
let mockProducts: Array<{
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string | null;
}> = [];

mock.module('@/features/ai-assistant/data/list-products-for-ai.data', () => ({
  listProductsForAiData: async () => mockProducts,
}));

// Helper that produces N fake product items named "Producto 1" … "Producto N"
function makeProducts(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `prod-${i + 1}`,
    name: `Producto ${i + 1}`,
    price: (i + 1) * 100,
    stock: i + 1,
    category: null,
  }));
}

// Shorthand type so tests can call execute without TypeScript complaints
type ToolWithExecute = { execute: (params: { name_filter?: string }) => Promise<string> };

describe('list_products tool — FR-1 output cap', () => {
  it('unfiltered list with 25 items renders exactly 20 items and appends the truncation notice', async () => {
    mockProducts = makeProducts(25);

    const { buildReadTools } = await import('@/features/ai-assistant/services/ai-tools.service');
    const tool = (buildReadTools('store-test', { isOwner: true, permissions: null }).list_products as unknown as ToolWithExecute);
    const result = await tool.execute({ name_filter: undefined });

    // Exactly 20 numbered product lines must appear
    const numberedLines = result.split('\n').filter((l) => /^\d+\./.test(l));
    expect(numberedLines).toHaveLength(20);

    // Truncation notice must include the correct remainder count (25 − 20 = 5)
    expect(result).toContain('...y 5 productos más no se muestran.');
    expect(result).toContain('Usá name_filter para buscar uno específico.');
  });

  it('unfiltered list with ≤20 items renders all items with no truncation line', async () => {
    mockProducts = makeProducts(15);

    const { buildReadTools } = await import('@/features/ai-assistant/services/ai-tools.service');
    const tool = (buildReadTools('store-test', { isOwner: true, permissions: null }).list_products as unknown as ToolWithExecute);
    const result = await tool.execute({ name_filter: undefined });

    // All 15 items must appear — no items dropped
    const numberedLines = result.split('\n').filter((l) => /^\d+\./.test(l));
    expect(numberedLines).toHaveLength(15);

    // No truncation notice when the total is within the cap
    expect(result).not.toContain('productos más no se muestran');
  });

  it('filtered list with 25 results renders all 25 without truncation', async () => {
    mockProducts = makeProducts(25);

    const { buildReadTools } = await import('@/features/ai-assistant/services/ai-tools.service');
    const tool = (buildReadTools('store-test', { isOwner: true, permissions: null }).list_products as unknown as ToolWithExecute);
    // All 25 products are named "Producto N" — "Producto" matches every one of them
    const result = await tool.execute({ name_filter: 'Producto' });

    // Filtered calls must return all matching results regardless of count
    const numberedLines = result.split('\n').filter((l) => /^\d+\./.test(l));
    expect(numberedLines).toHaveLength(25);

    // Filtered calls must never append a truncation notice
    expect(result).not.toContain('productos más no se muestran');
  });
});
