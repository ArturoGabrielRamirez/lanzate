/**
 * Product Constants Index
 *
 * Re-exports all constants from the products feature.
 */

export * from "@/features/products/constants/product-detail-skeleton.constants";

export {
  PRODUCT_MESSAGES,
  PRODUCT_SUCCESS_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_VALIDATION_MESSAGES,
  INVENTORY_STATUS_MESSAGES,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_UI_MESSAGES,
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_LIST_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
  VARIANT_DETAIL_MESSAGES,
  VARIANT_SUMMARY_MESSAGES,
  PRODUCT_SUMMARY_MESSAGES,
  PRODUCT_METADATA_MESSAGES,
} from "@/features/products/constants/messages";

export {
  CREATE_PRODUCT_TOTAL_STEPS,
  PRODUCT_FORM_STEPS,
  CREATE_PRODUCT_INITIAL_VALUES,
  PRODUCT_MAX_IMAGES,
  PRODUCT_IMAGE_CONFIG,
} from "@/features/products/constants/create-product-form";

export {
  MIN_DESCRIPTION_LENGTH,
  MAX_DESCRIPTION_LENGTH,
} from "@/features/products/constants/ai-create-product";

export {
  PRODUCT_SORT_OPTIONS,
  PRODUCT_DEFAULT_SORT,
  getProductSortOptions,
} from "@/features/products/constants/product-sort.constants";

export {
  PRODUCT_STATUSES,
  PRODUCT_DEFAULT_STATUS,
  PRODUCT_STATUS_ACTIVE,
  PRODUCT_STATUS_BADGE_VARIANTS,
  PRODUCT_EDIT_STATUS_BADGE_VARIANTS,
  REVIEW_STATUS_PENDING,
} from "@/features/products/constants/product-status.constants";

export {
  PRODUCT_DEFAULT_PAGE,
  PRODUCT_DEFAULT_PAGE_SIZE,
  PRODUCT_LIST_SKELETON_ROWS,
  PRODUCT_PAGE_SIZE_OPTIONS,
} from "@/features/products/constants/product-pagination.constants";

export {
  MOCK_CATEGORIES,
  MOCK_TAGS,
} from "@/features/products/constants/product-mock.constants";

export {
  PRODUCT_SALES_CHART_CONFIG,
  PRODUCT_SALES_CHART_DAYS_ES,
} from "@/features/products/constants/product-sales-chart.constants";

export { VARIANT_SUMMARY_MAX_VALUES_WITH_PRODUCT_TITLE } from "@/features/products/constants/variant-summary.constants";
export { LOW_STOCK_DEFAULT_THRESHOLD } from "@/features/products/constants/product-inventory.constants";

export { PRODUCT_ROW_GRID_CLASSNAME } from "@/features/products/constants/product-table.constants";

export {
  FACET_MIN_COVERAGE,
  FACET_MAX_GROUPS,
  FACET_MAX_VALUES_PER_GROUP,
} from "@/features/products/constants/facet.constants";
export { MAX_PRODUCT_PRICE, MIN_PRODUCT_PRICE } from "@/features/products/constants/product-price.constants";
export {
  INVENTORY_ADJUST_MAX_UNITS,
  STOCK_ADJUSTMENT_REASONS,
  STOCK_ADJUSTMENT_DEFAULT_REASON,
  STOCK_ADJUSTMENT_REASON_LABEL_KEYS,
  STOCK_ADJUSTMENT_NOTE_MAX_LENGTH,
  NAVI_STOCK_ADJUSTMENT_NOTE,
} from "@/features/products/constants/product-inventory-adjust.constants";
export { PRODUCT_DETAIL_TAB_PARAM, PRODUCT_DETAIL_TABS } from "@/features/products/constants/product-detail-tabs.constants";
