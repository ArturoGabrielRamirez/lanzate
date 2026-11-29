import type { ListBannerSpec } from '@/features/global/types/list-banner.types';
import type { ProductsBannerTranslate } from '@/features/products/types/products-banner.types';

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: ProductsBannerTranslate = (key) => key;

/**
 * The warning above the products list: how many active products have run out of stock. Nothing
 * when there are none. `t` is the translator of `products.list`.
 */
export function buildProductsBanner(count: number, t: ProductsBannerTranslate = keyAsText): ListBannerSpec | null {
  if (count <= 0) return null;

  return {
    variant: 'warning',
    title: t('bannerOutOfStockTitle'),
    message: t('bannerOutOfStockMessage', { count }),
  };
}
