/**
 * PlanLimitOverageBanner Component
 *
 * Server component. Renders a warning Alert when the user's current resource
 * usage exceeds their active plan's limits — always the result of a
 * downgrade or subscription cancellation, since existing resources are
 * grandfathered rather than auto-closed (see getPlanLimitOveragesService).
 * Renders nothing when there is no overage.
 */

import { AlertTriangle } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { getPlanDisplayName } from '@/features/subscriptions/config';
import type { PlanLimitOverages } from '@/features/subscriptions/types/plan-limits.types';

import type { AccountType } from '@prisma/client';

interface PlanLimitOverageBannerProps {
  overages: PlanLimitOverages;
  accountType: AccountType;
  className?: string;
}

export async function PlanLimitOverageBanner({
  overages,
  accountType,
  className,
}: PlanLimitOverageBannerProps) {
  const hasOverage = Boolean(overages.stores) || overages.perStore.length > 0;
  if (!hasOverage) {
    return null;
  }

  const t = await getTranslations('billing.limitOverageBanner');
  const tRoot = await getTranslations();

  return (
    <Item
      role="alert"
      variant="warning"
      rounded="md"
      padding="md"
      icon={<AlertTriangle />}
      iconVariant="warning"
      label={t('title')}
      className={className}
      descriptionClassName="whitespace-normal overflow-visible"
      description={
        <>
        <Text size="inherit" tone="inherit">{t('description', { plan: tRoot(getPlanDisplayName(accountType)) })}</Text>
        <ul className="mt-2 list-disc pl-4">
          {overages.stores && (
            <li>
              {t('storesLine', { current: overages.stores.current, limit: overages.stores.limit })}
            </li>
          )}
          {overages.perStore.map((store) => {
            const lines = [
              store.branches &&
                t('branchesLine', { current: store.branches.current, limit: store.branches.limit }),
              store.employees &&
                t('employeesLine', { current: store.employees.current, limit: store.employees.limit }),
              store.products &&
                t('productsLine', { current: store.products.current, limit: store.products.limit }),
            ].filter((line): line is string => Boolean(line));

            return (
              <li key={store.storeId}>
                <span className="font-medium">{store.storeName}:</span> {lines.join(' · ')}
              </li>
            );
          })}
        </ul>
        </>
      }
    />
  );
}
