import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
import { getBillingHistoryAction } from '@/features/billing/actions';
import {
  BillingFilters,
  BillingHistoryTable,
  BillingPageHeader,
} from '@/features/billing/components';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import { StoreComingSoon } from '@/features/stores/components/store-coming-soon';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.history');
  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function BillingPage() {
  const t = await getTranslations('billing.history');

  const { dbUser: user } = await requireAuth();

  const subscription = await getSubscriptionByUserEmailData(user.email);

  if (!subscription) {
    return (
      <StoreComingSoon
        title={t('noSubscription')}
        description={t('noSubscriptionDescription')}
      />
    );
  }

  const billingResult = await getBillingHistoryAction(subscription.id, {
    page: 1,
    pageSize: 10,
  });

  if (billingResult.hasError || !billingResult.payload) {
    return (
      <div className="space-y-6">
        <BillingPageHeader
          title={t('pageTitle')}
          subtitle={t('pageDescription')}
        />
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

  const { data: payments, page, totalPages } = billingResult.payload;

  return (
    <div className="space-y-6">
      <BillingPageHeader
        title={t('pageTitle')}
        subtitle={t('pageDescription')}
      />

      <BillingFilters />

      <div className="rounded-lg border border-border bg-card p-6 shadow-sm">
        <BillingHistoryTable
          payments={payments}
          emptyMessage={t('noPayments')}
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
