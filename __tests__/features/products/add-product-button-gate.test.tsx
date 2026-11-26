/**
 * AddProductButtonGate Component Tests
 *
 * Tests verify that the gate component correctly enforces product limits:
 * - Renders disabled button with tooltip when the product limit is reached
 * - Renders the normal create product trigger when the limit is not reached
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

import { AddProductButtonGate } from '@/features/products/components/add-product-button-gate';

// Mock next-intl
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

// Mock CreateProductForm to avoid dialog complexity in tests
mock.module('@/features/products/components/create-form/create-product-form', () => ({
  CreateProductForm: ({ trigger }: { trigger: React.ReactNode }) => (
    <div data-testid="create-product-form">{trigger}</div>
  ),
}));

// Mock Tooltip components
mock.module('@/features/global/components/tooltip/tooltip', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-wrapper">{children}</div>,
  TooltipTrigger: ({ children }: { children: React.ReactNode; asChild?: boolean }) => <div data-testid="tooltip-trigger">{children}</div>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <div data-testid="tooltip-content">{children}</div>,
}));

describe('AddProductButtonGate', () => {
  /**
   * Test: Gate renders disabled button with tooltip when product limit is reached.
   * FREE plan allows 50 products per store. When currentProductCount >= 50, the gate
   * should disable the button and show a tooltip with upgrade message.
   */
  it('renders a disabled button with tooltip when the product limit is reached', () => {
    const { container } = render(
      <AddProductButtonGate
        currentProductCount={50}
        accountType="FREE"
        storeId="test-store-id"
      />
    );

    // Tooltip wrapper should be present (limit reached path)
    expect(container.querySelector('[data-testid="tooltip-wrapper"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="tooltip-content"]')).toBeTruthy();

    // The button should be disabled
    const button = container.querySelector('button');
    expect(button).toBeTruthy();
    expect(button?.hasAttribute('disabled')).toBe(true);

    // CreateProductForm should NOT be rendered (limit reached, showing disabled state)
    expect(container.querySelector('[data-testid="create-product-form"]')).toBeNull();
  });

  /**
   * Test: Gate renders the create product trigger normally when limit is not reached.
   * When currentProductCount < limit, CreateProductForm with a trigger should be rendered.
   */
  it('renders the create product trigger normally when the limit is not reached', () => {
    const { container } = render(
      <AddProductButtonGate
        currentProductCount={10}
        accountType="FREE"
        storeId="test-store-id"
      />
    );

    // CreateProductForm should be rendered (not at limit)
    expect(container.querySelector('[data-testid="create-product-form"]')).toBeTruthy();

    // Tooltip wrapper should NOT be present (normal path, no limit)
    expect(container.querySelector('[data-testid="tooltip-wrapper"]')).toBeNull();
  });
});
