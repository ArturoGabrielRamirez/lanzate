/**
 * PlanCard / PlanComparisonGrid Component Tests
 *
 * Tests the PlanCard server component for:
 * - Rendering a disabled "Plan actual" badge when displaying the current plan
 * - Rendering a SubscriptionUpgradeButton when the plan is upgradeable
 * - Rendering no CTA when the plan is lower than the current plan
 *
 * Priority: HIGH - Core billing plan comparison UI
 */

import { render, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach, mock } from 'bun:test';

// Mock next-intl/server so the async server component can be rendered in tests
mock.module('next-intl/server', () => ({
  getTranslations: () => Promise.resolve((key: string) => key),
}));

// Mock SubscriptionUpgradeButton (client component with router dependency)
mock.module('@/features/billing/components/subscription-upgrade-button', () => ({
  SubscriptionUpgradeButton: ({
    currentPlan,
    targetPlan,
  }: {
    currentPlan: string;
    targetPlan: string;
  }) => (
    <button data-testid="upgrade-button" data-current={currentPlan} data-target={targetPlan}>
      Upgrade
    </button>
  ),
}));

// Import after mocking
import { PlanCard } from '@/features/billing/components/plan-card';

afterEach(() => {
  cleanup();
});

describe('PlanCard Component', () => {
  describe('Current plan display', () => {
    it('renders a disabled "Plan actual" badge when displaying the current plan', async () => {
      // FREE user viewing the FREE plan card
      const { getAllByText } = render(await PlanCard({ plan: 'FREE', currentAccountType: 'FREE' }));

      // currentPlanBadge key appears (mocked translations return the key)
      const badges = getAllByText('currentPlanBadge');
      expect(badges.length).toBeGreaterThan(0);

      // Upgrade button must NOT be present
      const upgradeButtons = document.querySelectorAll('[data-testid="upgrade-button"]');
      expect(upgradeButtons.length).toBe(0);
    });
  });

  describe('Upgradeable plan CTA', () => {
    it('renders a SubscriptionUpgradeButton when the plan is upgradeable from the current plan', async () => {
      // FREE user viewing the PRO plan card → can upgrade
      const { getByTestId } = render(await PlanCard({ plan: 'PRO', currentAccountType: 'FREE' }));

      const button = getByTestId('upgrade-button');
      expect(button).toBeDefined();
      expect(button.getAttribute('data-current')).toBe('FREE');
      expect(button.getAttribute('data-target')).toBe('PRO');
    });
  });

  describe('Lower plan CTA', () => {
    it('renders no CTA when the plan is lower than the current plan', async () => {
      // PRO user viewing the FREE plan card → cannot downgrade
      const { queryByTestId } = render(await PlanCard({ plan: 'FREE', currentAccountType: 'PRO' }));

      // No upgrade button
      const button = queryByTestId('upgrade-button');
      expect(button).toBeNull();

      // No "currentPlanBadge" in the CTA area (since it's not the current plan)
      // The header badge appears but the CTA area has no badge
      // We check there's no aria-disabled badge in the CTA div
      const disabledBadges = document.querySelectorAll('[aria-disabled="true"]');
      expect(disabledBadges.length).toBe(0);
    });
  });
});
