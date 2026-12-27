/**
 * PlanCard Component
 *
 * Server component that renders a single plan card in the plan comparison grid.
 * Shows plan name, price, all resource limits, feature rows, and a CTA.
 *
 * CTA logic:
 * - Current plan → disabled "Plan actual" badge
 * - Upgradeable plan → SubscriptionUpgradeButton
 * - Lower plan → no CTA
 */

import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
  SubscriptionUpgradeButton,
} from '@/features/billing/components/subscription-upgrade-button';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardHeader } from '@/features/global/components/base-card';
import {
  ACCOUNT_LIMITS,
  ACCOUNT_TYPES,
  canUpgradeTo,
  getPlanPrice,
  isPaidPlan,
} from '@/features/subscriptions/config';

import type { AccountType } from '@prisma/client';

interface PlanCardProps {
  plan: AccountType;
  currentAccountType: AccountType;
}

/** Format a numeric value for display (e.g. 1000 → "1.000") */
function formatLimit(value: number): string {
  return value.toLocaleString('es-AR');
}

export async function PlanCard({ plan, currentAccountType }: PlanCardProps) {
  const t = await getTranslations('billing.planComparison');
  const tPlans = await getTranslations('subscriptions.plans');

  const limits = ACCOUNT_LIMITS[plan];
  const price = getPlanPrice(plan);
  const isCurrentPlan = plan === currentAccountType;
  const canUpgrade = canUpgradeTo(currentAccountType, plan);

  // Derive the translated plan name from the plan type
  const planKey = plan.toLowerCase() as 'free' | 'pro' | 'enterprise';
  const planName = tPlans(`${planKey}.name`);

  const priceLabel =
    price === 0
      ? t('free')
      : `ARS ${price.toLocaleString('es-AR')} / mes`;

  const isEnterprise = plan === ACCOUNT_TYPES.ENTERPRISE;
  const isPro = plan === ACCOUNT_TYPES.PRO;

  return (
    <BaseCard variant={isCurrentPlan ? 'glow' : 'default'} rounded="md" grainy className="h-full">
      <BaseCardHeader
        title={planName}
        action={isCurrentPlan ? <Badge variant="default">{t('currentPlanBadge')}</Badge> : undefined}
      />

      <BaseCardContent className="flex flex-1 flex-col space-y-4">
        <p className="text-2xl font-semibold text-foreground">{priceLabel}</p>

        {/* Resource limits */}
        <ul className="space-y-2 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('limitRows.stores')}</span>
            <span className="font-medium">{formatLimit(limits.stores)}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('limitRows.productsPerStore')}</span>
            <span className="font-medium">{formatLimit(limits.productsPerStore)}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('limitRows.branchesPerStore')}</span>
            <span className="font-medium">{formatLimit(limits.branchesPerStore)}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('limitRows.employeesPerStore')}</span>
            <span className="font-medium">{formatLimit(limits.employeesPerStore)}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('limitRows.aiCallsPerMonth')}</span>
            <span className="font-medium">{formatLimit(limits.aiCallsPerMonth)}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">{t('limitRows.aiTokensPerMonth')}</span>
            <span className="font-medium">{formatLimit(limits.aiTokensPerMonth)}</span>
          </li>
        </ul>

        {/* Feature rows */}
        <div className="space-y-2 border-t border-border pt-4 text-sm">
          {/* All plans get Analytics */}
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-primary" />
            <span>{t('analyticsFeature')}</span>
          </div>

          {/* PRO gets standard support */}
          {isPro && (
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-primary" />
              <span>{t('standardSupportFeature')}</span>
            </div>
          )}

          {/* ENTERPRISE gets priority support */}
          {isEnterprise && (
            <>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-primary" />
                <span>{t('standardSupportFeature')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-primary" />
                <span>{t('prioritySupportFeature')}</span>
              </div>
            </>
          )}
        </div>

        {/* CTA area */}
        <div className="mt-auto pt-2">
          {isCurrentPlan ? (
            <Badge
              variant="outline"
              className="w-full cursor-default justify-center py-2 text-sm opacity-60"
              aria-disabled="true"
            >
              {t('currentPlanBadge')}
            </Badge>
          ) : canUpgrade && isPaidPlan(plan) ? (
            <SubscriptionUpgradeButton
              currentPlan={currentAccountType}
              targetPlan={plan}
              fullWidth
            />
          ) : null}
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
