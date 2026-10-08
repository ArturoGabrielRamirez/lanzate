/**
 * PlanComparisonGrid Component
 *
 * Server component that renders a responsive 3-column grid of PlanCard
 * components — one for FREE, PRO, and ENTERPRISE.
 *
 * The grid is 1 column on mobile and 3 columns on md+ screens.
 */

import { PlanCard } from '@/features/billing/components/plan-card';
import { ACCOUNT_TYPES } from '@/features/subscriptions/config';

import type { AccountType } from '@prisma/client';

interface PlanComparisonGridProps {
  currentAccountType: AccountType;
}

const PLANS_IN_ORDER: AccountType[] = [
  ACCOUNT_TYPES.FREE,
  ACCOUNT_TYPES.PRO,
  ACCOUNT_TYPES.ENTERPRISE,
];

export async function PlanComparisonGrid({ currentAccountType }: PlanComparisonGridProps) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {PLANS_IN_ORDER.map((plan) => (
        <PlanCard
          key={plan}
          plan={plan}
          currentAccountType={currentAccountType}
        />
      ))}
    </div>
  );
}
