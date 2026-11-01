/** Query parameter that holds the open tab of the product detail (`?tab=batches`), so a link can open it. */
export const PRODUCT_DETAIL_TAB_PARAM = 'tab';

/** Tabs of the product detail page. */
export const PRODUCT_DETAIL_TABS = {
  VARIANTS: 'variants',
  BATCHES: 'batches',
} as const;
