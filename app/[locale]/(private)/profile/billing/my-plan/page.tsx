import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { getUserSubscriptionStatusAction } from '@/features/billing/actions';
import {
  SubscriptionStatusCard,
} from '@/features/billing/components';
import { StoreComingSoon } from '@/features/stores/components/store-coming-soon';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.card');
  return {
    title: t('title'),
  };
}

export default async function MyPlanPage() {
  const t = await getTranslations('billing.card');
  const subscriptionResult = await getUserSubscriptionStatusAction();

  if (subscriptionResult.hasError || !subscriptionResult.payload) {
    return (
      <StoreComingSoon
        title={t('title')}
        description={t('notAvailable')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <SubscriptionStatusCard
        subscriptionStatus={subscriptionResult.payload}
        className="rounded-lg border border-border bg-card p-6 shadow-sm"
      />
    </div>
  );
}
