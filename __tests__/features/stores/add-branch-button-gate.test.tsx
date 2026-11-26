/**
 * AddBranchButtonGate Component Tests
 *
 * Tests verify that the gate component correctly enforces branch limits:
 * - Renders the create-branch trigger normally when the branch limit is not reached
 * - Renders disabled button with tooltip when the branch limit is reached
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

import { AddBranchButtonGate } from '@/features/stores/components/add-branch-button-gate';

// Mock next-intl
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

// Mock CreateBranchForm to avoid dialog complexity in tests
mock.module('@/features/stores/components/create-branch-form/create-branch-form', () => ({
  CreateBranchForm: ({ trigger }: { trigger: React.ReactNode }) => (
    <div data-testid="create-branch-form">{trigger}</div>
  ),
}));

// Mock Tooltip components
mock.module('@/features/global/components/tooltip/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-wrapper">{children}</div>,
  TooltipTrigger: ({ children }: { children: React.ReactNode; asChild?: boolean }) => <div data-testid="tooltip-trigger">{children}</div>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-content">{children}</div>,
}));

describe('AddBranchButtonGate', () => {
  /**
   * Test: Gate renders the create-branch trigger normally when the branch limit is not reached.
   * FREE plan allows 2 branches per store. When currentBranchCount < 2, the gate
   * should render CreateBranchForm with the trigger button (not disabled).
   */
  it('renders the create-branch trigger normally when the branch limit is not reached', () => {
    const { container } = render(
      <AddBranchButtonGate
        currentBranchCount={1}
        accountType="FREE"
        storeId="test-store-id"
      />
    );

    // CreateBranchForm should be rendered (not at limit)
    expect(container.querySelector('[data-testid="create-branch-form"]')).toBeTruthy();

    // Tooltip wrapper should NOT be present (normal path)
    expect(container.querySelector('[data-testid="tooltip-wrapper"]')).toBeNull();

    // The button inside CreateBranchForm should not be disabled
    const button = container.querySelector('button');
    expect(button).toBeTruthy();
    expect(button?.hasAttribute('disabled')).toBe(false);
  });

  /**
   * Test: Gate renders disabled button with tooltip when the branch limit is reached.
   * FREE plan allows 2 branches per store. When currentBranchCount >= 2, the gate
   * should disable the button and show a tooltip with upgrade message.
   */
  it('renders a disabled button with tooltip when the branch limit is reached', () => {
    const { container } = render(
      <AddBranchButtonGate
        currentBranchCount={2}
        accountType="FREE"
        storeId="test-store-id"
      />
    );

    // Tooltip wrapper should be present (limit reached)
    expect(container.querySelector('[data-testid="tooltip-wrapper"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="tooltip-content"]')).toBeTruthy();

    // CreateBranchForm should NOT be rendered
    expect(container.querySelector('[data-testid="create-branch-form"]')).toBeNull();
  });
});
