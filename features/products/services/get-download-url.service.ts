import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import {
  getDigitalProductData,
  incrementDownloadCountData,
  getOrderItemWithOrderData,
} from '@/features/products/data';
import type { DownloadUrlResponse } from '@/features/products/types/product.types';

/** D9: the only two digitalStatus values that mean the store already handed this over. */
const DOWNLOAD_ALLOWED_STATUSES = ['AVAILABLE', 'DELIVERED'];

/**
 * Business logic for download URL generation
 * - Validates user owns the order with this product
 * - Checks the store already made this item available (D9) — no screen calls
 *   this today, but the check has to be here for whenever one does, not left
 *   for later: without it, any buyer with any order for this product could
 *   download it regardless of payment or of the merchant ever unlocking it
 * - Checks expiration date
 * - Checks download limit
 * - Increments download count
 * - Returns download URL
 */
export async function getDownloadUrlService(
  productId: string,
  orderItemId: string,
  userId: string
): Promise<DownloadUrlResponse> {
  // Get digital product via data layer
  const digitalProduct = await getDigitalProductData(productId);

  if (!digitalProduct) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DIGITAL_PRODUCT_NOT_FOUND);
  }

  // Verify user owns an order containing this product via orderItemId (data layer)
  const orderItem = await getOrderItemWithOrderData(orderItemId);

  if (!orderItem) {
    throw new Error(PRODUCT_ERROR_MESSAGES.ORDER_ITEM_NOT_FOUND);
  }

  if (orderItem.order.userId !== userId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // Verify the order item contains this product
  if (orderItem.productId !== productId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.ORDER_ITEM_MISMATCH);
  }

  // The store has to have made it available first (D9, same gate
  // updateOrderFulfillmentService applies before digitalStatus can become
  // AVAILABLE: charged in full, or "Envíos/retiros sin pago" + confirmed).
  // No need to re-check payment here — digitalStatus already encodes it.
  if (!DOWNLOAD_ALLOWED_STATUSES.includes(orderItem.fulfillment.digitalStatus ?? '')) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DOWNLOAD_NOT_AVAILABLE);
  }

  // Check expiration date
  if (digitalProduct.expirationDate && digitalProduct.expirationDate < new Date()) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DOWNLOAD_EXPIRED);
  }

  // Check download limit
  if (
    digitalProduct.downloadLimit !== null &&
    digitalProduct.downloadCount >= digitalProduct.downloadLimit
  ) {
    throw new Error(PRODUCT_ERROR_MESSAGES.DOWNLOAD_LIMIT_REACHED);
  }

  // Increment download count via data layer
  await incrementDownloadCountData(digitalProduct.id);

  // Calculate downloads remaining
  const downloadsRemaining =
    digitalProduct.downloadLimit !== null
      ? digitalProduct.downloadLimit - digitalProduct.downloadCount - 1
      : undefined;

  return {
    downloadUrl: digitalProduct.downloadUrl,
    fileName: digitalProduct.fileName,
    fileSize: digitalProduct.fileSize,
    downloadsRemaining,
  };
}
