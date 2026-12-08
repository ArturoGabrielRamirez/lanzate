import type { SubscriptionStatus } from '@/features/billing/types/billing';
import type { MembershipBannerLabels } from '@/features/billing/types/components';
import type { ListBannerSpec, ListBannerVariant } from '@/features/global/types/list-banner.types';

const STATUS_BANNER_VARIANT: Record<string, ListBannerVariant> = {
  AUTHORIZED: 'info',
  PENDING: 'warning',
  CANCELLED: 'destructive',
};

/**
 * The one-line plan notice above the billing history: plan and status as the title, the next
 * billing date as the message and a link to the plan page. Texts come already translated.
 */
export function buildMembershipBanner(
  { planType, status, nextBillingDate }: SubscriptionStatus,
  labels: MembershipBannerLabels,
): ListBannerSpec {
  return {
    variant: STATUS_BANNER_VARIANT[status] ?? 'info',
    title: `${planType} · ${labels.statusLabel}`,
    message: nextBillingDate ? `${labels.nextBilling}: ${labels.nextBillingDate}` : labels.noBilling,
    action: { label: labels.viewPlan, href: '/profile/billing/my-plan' },
  };
}
