import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { requireAuth } from '@/features/auth/utils';
import { getBillingHistoryAction } from '@/features/billing/actions';
import {
  BillingFilters,
  BillingHistoryTable,
  BillingPageHeader,
  MembershipSummaryCard,
  PostPaymentBanner,
} from '@/features/billing/components';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import type { SubscriptionStatus } from '@/features/billing/types/billing';
import { ACCOUNT_TYPES } from '@/features/subscriptions/config';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.history');
  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function BillingPage() {
  const t = await getTranslations('billing.history');
  const tHistory = await getTranslations('billing.history');

  const { dbUser: user } = await requireAuth();

  const subscription = await getSubscriptionByUserEmailData(user.email);

  if (!subscription) {
    // FREE path: synthesize a FREE subscription status and show empty history
    const freeStatus: SubscriptionStatus = {
      planType: ACCOUNT_TYPES.FREE,
      status: 'PENDING',
      nextBillingDate: null,
      mercadopagoId: null,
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

        <MembershipSummaryCard subscriptionStatus={freeStatus} />

        <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <BillingHistoryTable
            payments={[]}
            emptyMessage={tHistory('emptyMessage')}
          />
        </div>
      </div>
    );
  }

  const billingResult = await getBillingHistoryAction(subscription.id, {
    page: 1,
    pageSize: 10,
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

        {/* <BillingPageHeader
          title={t('pageTitle')}
          subtitle={t('pageDescription')}
        /> */}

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
  const { data: payments, page, totalPages } = billingResult.payload;

  const subscriptionStatus: SubscriptionStatus = {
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

      <MembershipSummaryCard subscriptionStatus={subscriptionStatus} />

      <BillingFilters />

      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <BillingHistoryTable
          payments={payments}
          emptyMessage={tHistory('emptyMessage')}
        />
      </div>

      {totalPages > 1 && (
        <div className="text-center text-sm text-muted-foreground">
          {t('pagination', { page, totalPages })}
        </div>
      )}
    </div>
  );
}
