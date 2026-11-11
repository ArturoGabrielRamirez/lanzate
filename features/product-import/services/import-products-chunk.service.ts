import { isOpenStoreBranchData } from '@/features/product-import/data/is-open-store-branch.data';
import type {
  ImportProductOutcome,
  ImportProductsChunkInput,
  ImportProductsChunkResult,
} from '@/features/product-import/types/product-import.types';
import { buildCreateProductInput } from '@/features/product-import/utils/build-create-product-input';
import { classifyImportError } from '@/features/product-import/utils/classify-import-error';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { productBasicInfoSchema, productVariantSchema } from '@/features/products/schemas';
import { createProductService } from '@/features/products/services';

/**
 * Creates the products of one chunk, one by one, through the same service as the product form
 * (plan limits, attribute definitions, branch locks, one transaction per product).
 *
 * A product that cannot be created never stops the others: it is reported with the reason. The one
 * exception is the plan limit: once it is reached the rest of the chunk is reported without trying.
 *
 * @param ownerId - The store OWNER's id, which decides the plan (an employee's own plan is not the store's)
 * @throws BRANCH_NOT_FOUND when `stockBranchId` is not an open branch of the store: nothing is created
 */
export async function importProductsChunkService(
  input: ImportProductsChunkInput,
  ownerId: string
): Promise<ImportProductsChunkResult> {
  if (!(await isOpenStoreBranchData(input.storeId, input.stockBranchId))) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  const outcomes: ImportProductOutcome[] = [];
  let planLimitReached = false;

  for (const [index, draft] of input.products.entries()) {
    if (planLimitReached) {
      outcomes.push({ index, status: 'skipped', code: 'PLAN_LIMIT' });
      continue;
    }

    try {
      const createInput = buildCreateProductInput(draft, input.storeId, input.stockBranchId);
      await productBasicInfoSchema.validate(createInput.basicInfo, { abortEarly: false });
      for (const variant of createInput.variants ?? []) {
        await productVariantSchema.validate(variant, { abortEarly: false });
      }

      const product = await createProductService(createInput, ownerId);
      outcomes.push({ index, status: 'created', productId: product.id });
    } catch (error) {
      const code = classifyImportError(error);
      if (code === 'PLAN_LIMIT') planLimitReached = true;
      if (code === 'FAILED') console.error('[importProductsChunkService] Product failed:', error);
      outcomes.push({ index, status: code === 'INVALID' || code === 'FAILED' ? 'failed' : 'skipped', code });
    }
  }

  return { outcomes };
}
