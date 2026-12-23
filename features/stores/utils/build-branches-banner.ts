import type { ListBannerSpec } from '@/features/global/types/list-banner.types';
import type { BranchesBannerTranslate } from '@/features/stores/types/branches-banner.types';

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: BranchesBannerTranslate = (key) => key;

/**
 * The warning above the branches list: how many branches have no opening hours. Nothing when
 * there are none. `t` is the translator of `store.branches`.
 */
export function buildBranchesBanner(count: number, t: BranchesBannerTranslate = keyAsText): ListBannerSpec | null {
  if (count <= 0) return null;

  return {
    variant: 'warning',
    title: t('bannerNoHoursTitle'),
    message: t('bannerNoHoursMessage', { count }),
  };
}
