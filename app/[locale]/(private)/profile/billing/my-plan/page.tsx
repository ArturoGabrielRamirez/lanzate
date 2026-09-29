import { type Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
/* import { BillingPageHeader } from '@/features/billing/components/billing-page-header'; */
import { PlanComparisonGrid } from '@/features/billing/components/plan-comparison-grid';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.planComparison');
  return {
    title: t('title'),
  };
}

export default async function MyPlanPage() {
  /* const t = await getTranslations('billing.planComparison'); */

  const { dbUser: user } = await requireAuth();

  const subscription = await getSubscriptionByUserEmailData(user.email);
  const currentAccountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

  return (
    <div className="space-y-6">
      {/* <BillingPageHeader
        title={t('title')}
        subtitle={t('subtitle')}
      /> */}

      <PlanComparisonGrid currentAccountType={currentAccountType} />
    </div>
  );
}
