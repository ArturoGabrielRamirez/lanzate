/** Translates a key of the orders banner (`orders.list`), like the `t` of `getTranslations`. */
export type OrdersBannerTranslate = (
  key: 'bannerUnpaidTitle' | 'bannerUnpaidMessage' | 'bannerUnpaidAction',
  values?: { count: number },
) => string;
