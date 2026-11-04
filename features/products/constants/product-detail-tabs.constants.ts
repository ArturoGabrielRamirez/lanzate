/** Query parameter that holds the open tab of the product detail (`?tab=batches`), so a link can open it. */
export const PRODUCT_DETAIL_TAB_PARAM = 'tab';

/** Classes of the trigger of each tab of the product detail (an underline under the open one instead of a pill). */
export const PRODUCT_DETAIL_TAB_TRIGGER_CLASS =
  'flex items-center gap-2 rounded-none border-b-2 border-transparent px-4 py-3 text-sm font-medium data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none';

/** Tabs of the product detail page. */
export const PRODUCT_DETAIL_TABS = {
  VARIANTS: 'variants',
  BATCHES: 'batches',
} as const;
