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
  CreateProductForm: ({ trigger, isFirstProduct }: { trigger: React.ReactNode; isFirstProduct?: boolean }) => (
    <div data-testid="create-product-form" data-first-product={String(isFirstProduct)}>{trigger}</div>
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

  /**
   * Test: the first-time card of the create dialog is for a store with no products at all.
   * isFirstProduct is currentProductCount === 0 (0 products: true; 1 or more: false).
   */
  it('passes isFirstProduct=true to the create form when the store has 0 products', () => {
    const { container } = render(
      <AddProductButtonGate currentProductCount={0} accountType="FREE" storeId="test-store-id" />
    );
    expect(container.querySelector('[data-testid="create-product-form"]')?.getAttribute('data-first-product')).toBe('true');
  });

  it.each([1, 2, 49])('passes isFirstProduct=false to the create form when the store has %i product(s)', (count) => {
    const { container } = render(
      <AddProductButtonGate currentProductCount={count} accountType="FREE" storeId="test-store-id" />
    );
    expect(container.querySelector('[data-testid="create-product-form"]')?.getAttribute('data-first-product')).toBe('false');
  });

  it('renders nothing without create permission, even with 0 products', () => {
    const { container } = render(
      <AddProductButtonGate currentProductCount={0} accountType="FREE" storeId="test-store-id" canCreate={false} />
    );
    expect(container.querySelector('[data-testid="create-product-form"]')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
  });
});
