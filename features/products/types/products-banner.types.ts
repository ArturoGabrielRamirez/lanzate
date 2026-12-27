/** Translates a key of the products banner (`products.list`), like the `t` of `getTranslations`. */
export type ProductsBannerTranslate = (
  key: 'bannerOutOfStockTitle' | 'bannerOutOfStockMessage',
  values?: { count: number },
) => string;
