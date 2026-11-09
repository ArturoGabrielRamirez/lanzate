import { getProductStockBranchesData } from '@/features/products/data/get-product-stock-branches.data';

/**
 * The branch a new product's stock went to, to say so when the store has more than one: with one
 * branch there is nothing to tell. Null when the stock is in several branches (or none), where
 * naming one would be wrong.
 */
export async function getOpeningStockBranchNameService(productId: string, storeId: string): Promise<string | null> {
  const { storeBranchCount, branchNames } = await getProductStockBranchesData(productId, storeId);
  if (storeBranchCount <= 1 || branchNames.length !== 1) return null;
  return branchNames[0];
}
