/** Translates a key of the cash-shifts banner (`store.cashRegisters.history`), like the `t` of `getTranslations`. */
export type CashShiftsBannerTranslate = (
  key: 'bannerConflictTitle' | 'bannerConflictMessage' | 'bannerConflictAction',
  values?: { count: number },
) => string;
