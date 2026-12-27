/** Translates a key of the campaigns banner (`store.saleEvents`), like the `t` of `getTranslations`. */
export type SaleEventsBannerTranslate = (
  key: 'bannerEndingSoonTitle' | 'bannerEndingSoonMessage',
  values?: { count: number; days: number },
) => string;
