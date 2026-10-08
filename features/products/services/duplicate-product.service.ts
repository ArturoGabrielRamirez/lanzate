import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { checkProductOwnershipData } from '@/features/products/data';
import { duplicateFullProductData } from '@/features/products/data/duplicate-full-product.data';

/**
 * Duplicate Product Service
 *
 * Validates ownership and delegates to the data layer to clone the product.
 *
 * @param productId - The product to duplicate
 * @param storeId - The store ID (ownership check)
 * @returns The new product { id, name }
 */
export async function duplicateProductService(
    productId: string,
    storeId: string,
): Promise<{ id: string; name: string }> {
    const product = await checkProductOwnershipData(productId, storeId);

    if (!product) {
        throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    return duplicateFullProductData(productId, storeId);
}
