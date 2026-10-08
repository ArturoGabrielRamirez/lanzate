import { type Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { requireAuth } from '@/features/auth/utils';
/* import { BillingPageHeader } from '@/features/billing/components/billing-page-header'; */
import { PlanComparisonGrid } from '@/features/billing/components/plan-comparison-grid';
import { PlanLimitOverageBanner } from '@/features/billing/components/plan-limit-overage-banner';
import { getSubscriptionByUserEmailData } from '@/features/billing/data';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';
import { getPlanLimitOveragesService } from '@/features/subscriptions/services/get-plan-limit-overages.service';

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

  const overages = await getPlanLimitOveragesService(user.id, currentAccountType);

  return (
    <div className="space-y-6">
      {/* <BillingPageHeader
        title={t('title')}
        subtitle={t('subtitle')}
      /> */}

      <PlanLimitOverageBanner overages={overages} accountType={currentAccountType} />

      <PlanComparisonGrid currentAccountType={currentAccountType} />
    </div>
  );
}
