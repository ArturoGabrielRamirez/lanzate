/** Translates a key of the employees banner (`store.employees`), like the `t` of `getTranslations`. */
export type EmployeesBannerTranslate = (
  key: 'bannerExpiringTitle' | 'bannerExpiringMessage',
  values?: { count: number; days: number },
) => string;
