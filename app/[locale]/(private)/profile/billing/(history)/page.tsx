import { type Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getBillingHistoryAction } from '@/features/billing/actions';
import { BillingFilters } from '@/features/billing/components/billing-filters';
import { BillingHistoryPaginator } from '@/features/billing/components/billing-history-paginator';
import { BillingHistoryTable } from '@/features/billing/components/billing-history-table';
import { PostPaymentBanner } from '@/features/billing/components/post-payment-banner';
import { BILLING_PAYMENT_STATUS_FILTER_VALUES } from '@/features/billing/constants/billing-filters.constants';
import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import { SUBSCRIPTION_STATUS_TRANSLATION_KEYS } from '@/features/billing/constants/payment-status.constants';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import type { PaymentStatus, SubscriptionStatus } from '@/features/billing/types/billing';
import type { BillingPageProps } from '@/features/billing/types/components';
import { buildMembershipBanner } from '@/features/billing/utils/build-membership-banner';
import { ErrorState } from '@/features/global/components/error-state/error-state';
import { ListBanner } from '@/features/global/components/list-banner/list-banner';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { PAGE_SIZE_OPTIONS } from '@/features/global/constants';
import { formatDisplayDate } from '@/features/global/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.history');
  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const t = await getTranslations('billing.history');
  const tCard = await getTranslations('billing.card');
  const tStatus = await getTranslations('billing.subscriptionStatus');

  const { dbUser: user } = await requireAuth();

  const { page: pageParam, pageSize: pageSizeParam, status: statusParam } = await searchParams;

  const pageRaw = parseInt(pageParam ?? '1', 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const pageSizeRaw = parseInt(pageSizeParam ?? String(BILLING_DEFAULT_PAGE_SIZE), 10);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly string[]).includes(String(pageSizeRaw)) ? pageSizeRaw : BILLING_DEFAULT_PAGE_SIZE;

  const status =
    statusParam && (BILLING_PAYMENT_STATUS_FILTER_VALUES as readonly string[]).includes(statusParam)
      ? (statusParam as PaymentStatus)
      : undefined;

  const subscription = await getSubscriptionByUserEmailData(user.email);

  // Title and breadcrumb come from the section's top bar, so the page starts at the toolbar.
  const postPaymentBanner = (
    <Suspense fallback={null}>
      <PostPaymentBanner />
    </Suspense>
  );

  if (!subscription) {
    // FREE path: no subscription, so no plan notice and an empty history
    return (
      <ListPageLayout
        banner={postPaymentBanner}
        toolbar={<BillingFilters />}
        footer={<BillingHistoryPaginator currentPage={page} pageSize={pageSize} totalItems={0} />}
      >
        <BillingHistoryTable payments={[]} emptyMessage={t('emptyMessage')} />
      </ListPageLayout>
    );
  }

  const subscriptionStatus: SubscriptionStatus = {
    planType: subscription.accountType,
    status: subscription.status,
    nextBillingDate: subscription.nextBillingDate,
    mercadopagoId: subscription.mercadopagoPreapprovalId,
    lastPayment: null,
  };

  const statusKey = SUBSCRIPTION_STATUS_TRANSLATION_KEYS[subscriptionStatus.status];
  const membershipBanner = (
    <ListBanner
      {...buildMembershipBanner(subscriptionStatus, {
        statusLabel: statusKey ? tStatus(statusKey) : subscriptionStatus.status,
        nextBilling: tCard('nextBilling'),
        nextBillingDate: formatDisplayDate(subscriptionStatus.nextBillingDate),
        noBilling: tCard('nextBillingNone'),
        viewPlan: tCard('viewPlanLink'),
      })}
    />
  );

  const billingResult = await getBillingHistoryAction(subscription.id, {
    page,
    pageSize,
    status,
  });

  if (billingResult.hasError || !billingResult.payload) {
    return (
      <ListPageLayout
        banner={
          <>
            {postPaymentBanner}
            {membershipBanner}
          </>
        }
      >
        <ErrorState
          size="compact"
          title={t('error')}
          description={billingResult.message || t('errorDescription')}
        />
      </ListPageLayout>
    );
  }

  // PRO / ENTERPRISE path: full billing history
  const { data: payments, total } = billingResult.payload;

  return (
    <ListPageLayout
      banner={
        <>
          {postPaymentBanner}
          {membershipBanner}
        </>
      }
      toolbar={<BillingFilters />}
      footer={<BillingHistoryPaginator currentPage={page} pageSize={pageSize} totalItems={total} />}
    >
      <BillingHistoryTable payments={payments} emptyMessage={t('emptyMessage')} />
    </ListPageLayout>
  );
}
