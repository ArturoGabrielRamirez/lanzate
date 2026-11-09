/**
 * getOpeningStockBranchNameService Tests
 *
 * After creating a product, the aviso names the branch that received its stock, but only when the store
 * has more than one branch and the stock went to exactly one of them.
 */

import { describe, it, expect, mock } from 'bun:test';

let stockBranches: { storeBranchCount: number; branchNames: string[] } = { storeBranchCount: 2, branchNames: [] };
mock.module('@/features/products/data/get-product-stock-branches.data', () => ({
  getProductStockBranchesData: async () => stockBranches,
}));

const { getOpeningStockBranchNameService } = await import(
  '@/features/products/services/get-opening-stock-branch-name.service'
);

describe('getOpeningStockBranchNameService', () => {
  it('names the branch when the store has several and the stock went to one', async () => {
    stockBranches = { storeBranchCount: 2, branchNames: ['Sucursal Principal'] };

    expect(await getOpeningStockBranchNameService('p1', 's1')).toBe('Sucursal Principal');
  });

  it('says nothing with a single branch: there is nowhere else it could have gone', async () => {
    stockBranches = { storeBranchCount: 1, branchNames: ['Sucursal Principal'] };

    expect(await getOpeningStockBranchNameService('p1', 's1')).toBeNull();
  });

  it('says nothing when the stock is in more than one branch, or in none', async () => {
    stockBranches = { storeBranchCount: 3, branchNames: ['Principal', 'Norte'] };
    expect(await getOpeningStockBranchNameService('p1', 's1')).toBeNull();

    stockBranches = { storeBranchCount: 3, branchNames: [] };
    expect(await getOpeningStockBranchNameService('p1', 's1')).toBeNull();
  });
});
