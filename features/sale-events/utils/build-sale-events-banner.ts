import type { ListBannerSpec } from '@/features/global/types/list-banner.types';
import { SALE_EVENT_ENDING_SOON_DAYS } from '@/features/sale-events/constants/sale-event.constants';
import type { SaleEventsBannerTranslate } from '@/features/sale-events/types/sale-events-banner.types';

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: SaleEventsBannerTranslate = (key) => key;

/**
 * The warning above the campaigns list: how many active campaigns end within the next days.
 * Nothing when there are none. `t` is the translator of `store.saleEvents`.
 */
export function buildSaleEventsBanner(count: number, t: SaleEventsBannerTranslate = keyAsText): ListBannerSpec | null {
  if (count <= 0) return null;

  return {
    variant: 'warning',
    title: t('bannerEndingSoonTitle'),
    message: t('bannerEndingSoonMessage', { count, days: SALE_EVENT_ENDING_SOON_DAYS }),
  };
}
