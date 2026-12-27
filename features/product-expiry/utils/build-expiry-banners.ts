import type { ListBannerSpec } from '@/features/global/types/list-banner.types';
import { EXPIRY_BANNER_MIN_COUNT } from '@/features/product-expiry/constants/expiry-banners.constants';
import type { ExpiryBannersInput, ExpiryBannersTranslate } from '@/features/product-expiry/types/expiry-list.types';
import { expiryPendingReportsHref } from '@/features/product-expiry/utils/expiry-pending-reports-href';

/** Without a translator the keys themselves are the texts (enough to know which banner it is). */
const keyAsText: ExpiryBannersTranslate = (key) => key;

/**
 * The banners above the expiry list, in this order: active lots that already expired
 * (destructive), active lots about to expire (warning), and reports waiting for approval (info,
 * with the way to the reports page filtered on the pending ones). The last one is the old
 * "pending reports" notice: it asks who can approve to review them, and only offers to follow
 * them to anyone else. Nothing when there is nothing to say. `t` is the translator of
 * `store.productExpiry`.
 */
export function buildExpiryBanners(
  { expiredCount, nearExpiryCount, pendingReportsCount, canApprove, subdomain }: ExpiryBannersInput,
  t: ExpiryBannersTranslate = keyAsText,
): ListBannerSpec[] {
  const banners: ListBannerSpec[] = [];

  if (expiredCount >= EXPIRY_BANNER_MIN_COUNT) {
    const values = { count: expiredCount };
    banners.push({
      variant: 'destructive',
      title: t('banners.expiredTitle', values),
      message: t('banners.expiredMessage', values),
    });
  }

  if (nearExpiryCount >= EXPIRY_BANNER_MIN_COUNT) {
    const values = { count: nearExpiryCount };
    banners.push({
      variant: 'warning',
      title: t('banners.nearExpiryTitle', values),
      message: t('banners.nearExpiryMessage', values),
    });
  }

  if (pendingReportsCount >= EXPIRY_BANNER_MIN_COUNT) {
    const values = { count: pendingReportsCount };
    banners.push({
      variant: 'info',
      message: t(canApprove ? 'pendingNotice.canApprove' : 'pendingNotice.waiting', values),
      action: {
        label: t(canApprove ? 'pendingNotice.review' : 'pendingNotice.view'),
        href: expiryPendingReportsHref(subdomain),
      },
    });
  }

  return banners;
}
