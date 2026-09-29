import { type Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getBillingHistoryAction } from '@/features/billing/actions';
import {
  BillingFilters,
  BillingHistoryPaginator,
  BillingHistoryTable,
  BillingPageHeader,
  MembershipSummaryCard,
  PostPaymentBanner,
} from '@/features/billing/components';
import { BILLING_PAYMENT_STATUS_FILTER_VALUES } from '@/features/billing/constants/billing-filters.constants';
import { BILLING_DEFAULT_PAGE_SIZE } from '@/features/billing/constants/invoice.constants';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import type { PaymentStatus, SubscriptionStatus } from '@/features/billing/types/billing';
import type { BillingPageProps } from '@/features/billing/types/components';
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
  const pageSize = [5, 10, 20, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : BILLING_DEFAULT_PAGE_SIZE;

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
        {/* <BillingPageHeader
          title={t('pageTitle')}
          subtitle={t('pageDescription')}
        /> */}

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

        <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center">
          <h2 className="text-lg font-semibold text-destructive">
            {t('error')}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {billingResult.message || t('errorDescription')}
          </p>
        </div>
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
