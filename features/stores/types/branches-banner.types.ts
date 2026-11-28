/** Translates a key of the branches banner (`store.branches`), like the `t` of `getTranslations`. */
export type BranchesBannerTranslate = (
  key: 'bannerNoHoursTitle' | 'bannerNoHoursMessage',
  values?: { count: number },
) => string;
