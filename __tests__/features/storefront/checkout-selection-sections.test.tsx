/**
 * Checkout selection sections (branch and payment method)
 *
 * They draw each choice as the store's own selectable card, which is a toggle button (focus,
 * click, Enter and Space, aria-pressed). Verifies that choosing calls the handler, that the
 * chosen one is marked, that a branch without stock cannot be chosen, and the empty and loading
 * states.
 */

import { describe, expect, it } from 'bun:test';

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { CheckoutBranchSection } from '@/features/storefront/components/checkout-branch-section';
import { CheckoutPaymentSection } from '@/features/storefront/components/checkout-payment-section';
import type { StorefrontBranch, StorefrontPaymentMethod } from '@/features/storefront/types/storefront-branches.types';

const BRANCHES: StorefrontBranch[] = [
  { branchId: 'b1', name: 'Centro', fulfillmentTypes: ['PICKUP'], disabled: false, deliveryFlatRate: null, deliveryFreeAbove: null },
  {
    branchId: 'b2',
    name: 'Norte',
    fulfillmentTypes: ['PICKUP', 'DELIVERY'],
    disabled: true,
    disabledReason: 'stock',
    deliveryFlatRate: null,
    deliveryFreeAbove: null,
  },
];

const METHODS: StorefrontPaymentMethod[] = [
  { id: 'm1', type: 'CASH', label: null, customKey: null, surchargeType: 'PERCENTAGE', surchargeValue: 0 },
  { id: 'm2', type: 'TRANSFER', label: null, customKey: null, surchargeType: 'PERCENTAGE', surchargeValue: 0 },
];

function renderBranches(overrides: Partial<React.ComponentProps<typeof CheckoutBranchSection>> = {}) {
  const calls: string[] = [];
  const view = render(
    <CheckoutBranchSection
      branches={BRANCHES}
      branchesLoading={false}
      cartEmpty={false}
      selectedBranchId={null}
      selectedFulfillmentType={null}
      onBranchSelect={(id) => calls.push(id)}
      onFulfillmentSelect={() => {}}
      {...overrides}
    />,
  );
  return { calls, ...view };
}

function renderMethods(overrides: Partial<React.ComponentProps<typeof CheckoutPaymentSection>> = {}) {
  const calls: string[] = [];
  const view = render(
    <CheckoutPaymentSection
      paymentMethods={METHODS}
      methodsLoading={false}
      selectedBranchId="b1"
      selectedPaymentMethodId={null}
      onSelect={(id) => calls.push(id)}
      {...overrides}
    />,
  );
  return { calls, ...view };
}

describe('CheckoutBranchSection', () => {
  it('lists the branches as toggle buttons, none chosen', () => {
    renderBranches();

    const centro = screen.getByRole('button', { name: /Centro/ });
    expect(centro.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: /Norte/ })).toBeTruthy();
  });

  it('chooses a branch with a click and with the keyboard', () => {
    const { calls } = renderBranches();

    fireEvent.click(screen.getByRole('button', { name: /Centro/ }));
    fireEvent.keyDown(screen.getByRole('button', { name: /Centro/ }), { key: 'Enter' });

    expect(calls).toEqual(['b1', 'b1']);
  });

  it('marks the chosen branch', () => {
    renderBranches({ selectedBranchId: 'b1', selectedFulfillmentType: 'PICKUP' });

    expect(screen.getByRole('button', { name: /Centro/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Norte/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('does not let a branch without stock be chosen', () => {
    const { calls } = renderBranches();

    const norte = screen.getByRole('button', { name: /Norte/ });
    fireEvent.click(norte);
    fireEvent.keyDown(norte, { key: 'Enter' });

    expect(calls).toEqual([]);
    expect(norte.getAttribute('aria-disabled')).toBe('true');
    expect(norte.getAttribute('tabindex')).toBeNull();
  });

  it('offers the fulfillment types of the chosen branch', () => {
    renderBranches({ selectedBranchId: 'b2', selectedFulfillmentType: 'PICKUP' });

    expect(screen.getAllByRole('button').length).toBeGreaterThanOrEqual(4);
  });

  it('shows the empty cart message instead of branches', () => {
    renderBranches({ cartEmpty: true });

    expect(screen.queryByRole('button', { name: /Centro/ })).toBeNull();
  });
});

describe('CheckoutPaymentSection', () => {
  it('lists the payment methods as toggle buttons', () => {
    renderMethods();

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true);
  });

  it('chooses a method with a click and with Space', () => {
    const { calls } = renderMethods();
    const [first, second] = screen.getAllByRole('button');

    fireEvent.click(first);
    fireEvent.keyDown(second, { key: ' ' });

    expect(calls).toEqual(['m1', 'm2']);
  });

  it('marks the chosen method and shows its check', () => {
    renderMethods({ selectedPaymentMethodId: 'm2' });

    const [first, second] = screen.getAllByRole('button');
    expect(first.getAttribute('aria-pressed')).toBe('false');
    expect(second.getAttribute('aria-pressed')).toBe('true');
    expect(second.querySelectorAll('svg').length).toBeGreaterThan(first.querySelectorAll('svg').length);
  });

  it('asks for a branch first when there is none', () => {
    renderMethods({ selectedBranchId: null });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows no buttons while loading', () => {
    renderMethods({ methodsLoading: true });

    expect(screen.queryByRole('button')).toBeNull();
  });
});
