/**
 * InviteEmployeeButtonGate Component Tests
 *
 * Tests verify that the gate component correctly enforces employee invitation limits:
 * - Renders a disabled button with tooltip when the employee limit is reached
 * - Renders the invite trigger normally when the limit is not reached
 *
 * The currentEmployeeCount includes both active employees AND pending invitations.
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

import { InviteEmployeeButtonGate } from '@/features/employees/components/invite-employee-button-gate';

// Mock next-intl
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

// Mock InviteEmployeeDialog to avoid complex dialog rendering in tests
mock.module('@/features/employees/components/invite-employee-dialog', () => ({
  InviteEmployeeDialog: () => <div data-testid="invite-employee-dialog" />,
}));

// Mock Tooltip components
mock.module('@/features/global/components/tooltip/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-wrapper">{children}</div>,
  TooltipTrigger: ({ children }: { children: React.ReactNode; asChild?: boolean }) => <div data-testid="tooltip-trigger">{children}</div>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-content">{children}</div>,
}));

describe('InviteEmployeeButtonGate', () => {
  /**
   * Test: Gate renders a disabled button with tooltip when the employee limit is reached.
   * FREE plan allows 3 employees per store (active + pending combined).
   * When currentEmployeeCount >= 3, the gate should disable the button and show tooltip.
   */
  it('renders a disabled button with tooltip when the employee limit is reached', () => {
    const { container } = render(
      <InviteEmployeeButtonGate
        currentEmployeeCount={3}
        accountType="FREE"
        storeId="test-store-id"
        subdomain="test-store"
      />
    );

    // Tooltip wrapper should be present (limit reached)
    expect(container.querySelector('[data-testid="tooltip-wrapper"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="tooltip-content"]')).toBeTruthy();

    // The button should be disabled
    const button = container.querySelector('button');
    expect(button).toBeTruthy();
    expect(button?.hasAttribute('disabled')).toBe(true);

    // InviteEmployeeDialog should NOT be rendered (limit reached, showing disabled state)
    expect(container.querySelector('[data-testid="invite-employee-dialog"]')).toBeNull();
  });

  /**
   * Test: Gate renders the invite trigger normally when the limit is not reached.
   * When currentEmployeeCount < limit, the normal invite button should be rendered.
   */
  it('renders the invite trigger normally when the limit is not reached', () => {
    const { container } = render(
      <InviteEmployeeButtonGate
        currentEmployeeCount={1}
        accountType="FREE"
        storeId="test-store-id"
        subdomain="test-store"
      />
    );

    // Tooltip wrapper should NOT be present (not at limit)
    expect(container.querySelector('[data-testid="tooltip-wrapper"]')).toBeNull();

    // Button should be clickable (not disabled)
    const button = container.querySelector('button');
    expect(button).toBeTruthy();
    expect(button?.hasAttribute('disabled')).toBe(false);
  });
});
