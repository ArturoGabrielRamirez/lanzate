import type { ListBannerSpec } from '@/features/global/types/list-banner.types';
import { ORDERS_UNPAID_BANNER_QUERY } from '@/features/sales/constants/order-status-tone.constants';
import type { OrdersBannerTranslate } from '@/features/sales/types/orders-banner.types';

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: OrdersBannerTranslate = (key) => key;

/**
 * The notice above the orders list: how many open orders have not been paid yet. Nothing when
 * there are none. The action applies the same filters (open + unpaid) to the list through the URL
 * (a path without the locale prefix). `t` is the translator of `orders.list`.
 */
export function buildOrdersBanner(
  count: number,
  subdomain: string,
  t: OrdersBannerTranslate = keyAsText,
): ListBannerSpec | null {
  if (count <= 0) return null;

  const values = { count };
  return {
    variant: 'info',
    title: t('bannerUnpaidTitle', values),
    message: t('bannerUnpaidMessage', values),
    action: {
      label: t('bannerUnpaidAction', values),
      href: `/stores/${subdomain}/orders?${ORDERS_UNPAID_BANNER_QUERY}`,
    },
  };
}
