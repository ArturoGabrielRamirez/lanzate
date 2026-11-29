import { type Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getBillingHistoryAction } from '@/features/billing/actions';
import { BillingFilters } from '@/features/billing/components/billing-filters';
import { BillingHistoryPaginator } from '@/features/billing/components/billing-history-paginator';
import { BillingHistoryTable } from '@/features/billing/components/billing-history-table';
import { BillingPageHeader } from '@/features/billing/components/billing-page-header';
import { MembershipSummaryCard } from '@/features/billing/components/membership-summary-card';
import { PostPaymentBanner } from '@/features/billing/components/post-payment-banner';
import { BILLING_PAYMENT_STATUS_FILTER_VALUES } from '@/features/billing/constants/billing-filters.constants';
import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import type { PaymentStatus, SubscriptionStatus } from '@/features/billing/types/billing';
import type { BillingPageProps } from '@/features/billing/types/components';
import { ErrorState } from '@/features/global/components/error-state/error-state';
import { PAGE_SIZE_OPTIONS } from '@/features/global/constants';
/* import { ACCOUNT_TYPES } from '@/features/subscriptions/config'; */

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.history');
  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const t = await getTranslations('billing.history');
  const tHistory = await getTranslations('billing.history');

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

  if (!subscription) {
    // FREE path: synthesize a FREE subscription status and show empty history
    /* const freeStatus: SubscriptionStatus = {
      planType: ACCOUNT_TYPES.FREE,
      status: 'PENDING',
      nextBillingDate: null,
      mercadopagoId: null,
      lastPayment: null,
    }; */

    return (
      <div className="flex grow min-h-0 flex-col gap-6">
        {/* Post-payment banner — self-hides when collection_status param is absent */}
        <Suspense fallback={null}>
          <PostPaymentBanner />
        </Suspense>

        <BillingPageHeader
          title={t('pageTitle')}
          subtitle={t('pageDescription')}
        />

        <BillingFilters />

        <div className="flex flex-1 min-h-0 flex-col gap-4">
          <div className="flex flex-1 min-h-0 flex-col">
            <BillingHistoryTable
              payments={[]}
              emptyMessage={tHistory('emptyMessage')}
            />
          </div>

          <BillingHistoryPaginator
            currentPage={page}
            pageSize={pageSize}
            totalItems={0}
          />
        </div>
        {/* <MembershipSummaryCard subscriptionStatus={freeStatus} /> */}

      </div>
    );
  }

  const billingResult = await getBillingHistoryAction(subscription.id, {
    page,
    pageSize,
    status,
  });

  if (billingResult.hasError || !billingResult.payload) {
    const errorStatus: SubscriptionStatus = {
      planType: subscription.accountType,
      status: subscription.status,
      nextBillingDate: subscription.nextBillingDate,
      mercadopagoId: subscription.mercadopagoPreapprovalId,
      lastPayment: null,
    };

    return (
      <div className="space-y-6">
        {/* Post-payment banner — self-hides when collection_status param is absent */}
        <Suspense fallback={null}>
          <PostPaymentBanner />
        </Suspense>

        <BillingPageHeader
          title={t('pageTitle')}
          subtitle={t('pageDescription')}
        />

        <MembershipSummaryCard subscriptionStatus={errorStatus} />

        <ErrorState
          size="compact"
          title={t('error')}
          description={billingResult.message || t('errorDescription')}
        />
      </div>
    );
  }

  // PRO / ENTERPRISE path: full billing history
  const { data: payments, total } = billingResult.payload;

  const subscriptionStatus: SubscriptionStatus = {
    planType: subscription.accountType,
    status: subscription.status,
    nextBillingDate: subscription.nextBillingDate,
    mercadopagoId: subscription.mercadopagoPreapprovalId,
    lastPayment: null,
  };

  return (
    <div className="flex grow min-h-0 flex-col gap-6">
      {/* Post-payment banner — self-hides when collection_status param is absent */}
      <Suspense fallback={null}>
        <PostPaymentBanner />
      </Suspense>

      <BillingPageHeader
        title={t('pageTitle')}
        subtitle={t('pageDescription')}
      />

      <MembershipSummaryCard subscriptionStatus={subscriptionStatus} />

      <BillingFilters />

      <div className="flex flex-1 min-h-0 flex-col">
        <BillingHistoryTable
          payments={payments}
          emptyMessage={tHistory('emptyMessage')}
        />
      </div>

      <BillingHistoryPaginator
        currentPage={page}
        pageSize={pageSize}
        totalItems={total}
      />
    </div>
  );
}
