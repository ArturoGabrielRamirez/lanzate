import { getStoreInventoryData } from '@/features/products/data/get-store-inventory.data';
import type {
  BranchInfo,
  VariantWithInventory,
} from '@/features/products/types/inventory.types';

export interface GetStoreInventoryResult {
  variants: VariantWithInventory[];
  branches: BranchInfo[];
}

/**
 * Get Store Inventory Service
 *
 * Orchestrates data access and performs serialization/mapping needed for the UI.
 * - Converts Prisma Decimal fields to numbers for safe serialization (RSC/actions)
 */
export async function getStoreInventoryService(
  storeId: string
): Promise<GetStoreInventoryResult> {
  const { variants, branches } = await getStoreInventoryData(storeId);

  const serializedVariants: VariantWithInventory[] = variants.map((variant) => ({
    ...(variant as unknown as VariantWithInventory),
    price: variant.price ? Number(variant.price) : null,
    promotionalPrice: variant.promotionalPrice
      ? Number(variant.promotionalPrice)
      : null,
    cost: variant.cost ? Number(variant.cost) : null,
  }));

  return { variants: serializedVariants, branches };
}
