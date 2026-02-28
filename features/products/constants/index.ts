/**
 * Product Constants Index
 *
 * Re-exports all constants from the products feature.
 */

export {
  PRODUCT_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_VALIDATION_MESSAGES,
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_UI_MESSAGES,
} from '@/features/products/constants/messages';

export {
  CREATE_PRODUCT_TOTAL_STEPS,
  CREATE_PRODUCT_INITIAL_VALUES,
} from '@/features/products/constants/create-product-form';

export {
  MIN_DESCRIPTION_LENGTH,
  MAX_DESCRIPTION_LENGTH,
} from '@/features/products/constants/ai-create-product';
