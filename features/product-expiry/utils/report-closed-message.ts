import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';

/** Why a report can't be edited, approved or rejected any more: it was approved, or rejected/withdrawn. */
export function reportClosedMessage(status: string): string {
  return status === 'REJECTED' ? PRODUCT_EXPIRY_ERROR_MESSAGES.REPORT_ALREADY_REJECTED : PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_APPROVED;
}
