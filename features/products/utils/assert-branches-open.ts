import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import type { OpeningStockBranchOption } from '@/features/products/types/opening-stock-branch.types';

/**
 * Every id must be an open branch of the store (read under the stock lock, see
 * lockOpenStoreBranchesForStockData). For the stock rows a caller names itself: without this a branch
 * of ANOTHER store, or a closed one, took the units.
 */
export function assertBranchesOpen(openBranches: OpeningStockBranchOption[], branchIds: string[]): void {
  const open = new Set(openBranches.map((branch) => branch.id));
  if (branchIds.some((id) => !open.has(id))) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }
}
