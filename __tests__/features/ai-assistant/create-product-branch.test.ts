/**
 * Lanzatito create_product — which branch gets the stock
 *
 * The stock goes to ONE branch. With several branches and stock to load, the assistant must not pick
 * one by itself: the tool answers with the question (the model repeats it as is) and the product is
 * created only once the owner has said which. With one branch, or no stock, nothing is asked.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

mock.module('next/cache', () => ({ revalidatePath: () => {} }));

type Branch = { id: string; name: string; address: string | null; isMain: boolean };
let branches: Branch[] = [];
const createdWith: Array<Record<string, unknown>> = [];

mock.module('@/features/ai-assistant/data/list-branches-for-ai.data', () => ({
  listBranchesForAiData: async () => branches,
}));
mock.module('@/features/ai-assistant/data/create-product-from-ai.data', () => ({
  createProductFromAiData: async (input: Record<string, unknown>) => {
    createdWith.push(input);
    return { id: 'p1', name: input.name, price: input.price, stock: input.stock };
  },
}));

type CreateTool = {
  execute: (params: {
    name: string;
    price: number;
    stock: number;
    branchId?: string;
  }) => Promise<{
    success: boolean;
    needsBranch?: boolean;
    branches?: Array<{ id: string; name: string; isMain: boolean }>;
    summary: string;
  }>;
};

async function createTool() {
  const { buildWriteTools } = await import('@/features/ai-assistant/services/ai-tools.service');
  const access = { isOwner: true, permissions: null } as never;
  return buildWriteTools('store-1', 'user-1', access).create_product as unknown as CreateTool;
}

const principal: Branch = { id: 'b-main', name: 'Principal', address: null, isMain: true };
const norte: Branch = { id: 'b-norte', name: 'Norte', address: null, isMain: false };

beforeEach(() => {
  createdWith.length = 0;
});

describe('create_product with several branches', () => {
  it('asks which branch instead of picking one, and creates nothing yet', async () => {
    branches = [principal, norte];
    const tool = await createTool();

    const result = await tool.execute({ name: 'Yerba', price: 100, stock: 10 });

    expect(result.success).toBe(false);
    expect(result.needsBranch).toBe(true);
    expect(result.summary).toContain('Principal (principal), Norte');
    expect(result.summary).toContain('¿En cuál cargo las 10 unidades');
    expect(result.branches).toEqual([
      { id: 'b-main', name: 'Principal', isMain: true },
      { id: 'b-norte', name: 'Norte', isMain: false },
    ]);
    expect(createdWith).toHaveLength(0);
  });

  it('creates it in the branch chosen and says where the stock went', async () => {
    branches = [principal, norte];
    const tool = await createTool();

    const result = await tool.execute({ name: 'Yerba', price: 100, stock: 10, branchId: 'b-norte' });

    expect(result.success).toBe(true);
    expect(createdWith[0].branchId).toBe('b-norte');
    expect(result.summary).toContain('10 unidades de stock inicial en Norte');
  });

  it('does not accept a branch that is not one of the store, and creates nothing', async () => {
    branches = [principal, norte];
    const tool = await createTool();

    const result = await tool.execute({ name: 'Yerba', price: 100, stock: 10, branchId: 'made-up' });

    expect(result.success).toBe(false);
    expect(result.summary).toContain('No encontré esa sucursal');
    expect(createdWith).toHaveLength(0);
  });

  it('asks nothing when there is no stock to load', async () => {
    branches = [principal, norte];
    const tool = await createTool();

    const result = await tool.execute({ name: 'Yerba', price: 100, stock: 0 });

    expect(result.success).toBe(true);
    expect(createdWith).toHaveLength(1);
    expect(createdWith[0].branchId).toBeUndefined();
  });
});

describe('create_product with a single branch', () => {
  it('does not ask and does not name the branch: there is nowhere else it could go', async () => {
    branches = [principal];
    const tool = await createTool();

    const result = await tool.execute({ name: 'Yerba', price: 100, stock: 10 });

    expect(result.success).toBe(true);
    expect(result.summary).not.toContain(' en Principal');
    expect(createdWith).toHaveLength(1);
  });
});
