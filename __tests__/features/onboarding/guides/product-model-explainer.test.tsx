/**
 * ProductModelExplainer (first-time guidance, stage 4: G3)
 * Two tabs, "Producto simple" (default) and "Con variantes"; each shows its own diagram, in the compact size.
 */

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ProductModelExplainer } from '@/features/onboarding/guides/components/product-model-explainer';
import messages from '@/messages/es.json';

// Radix Tabs asks for requestAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame;

afterEach(cleanup);

const model = messages.onboarding.guides.productModel;
const simple = messages.onboarding.guides.concept.productSimple;
const variants = messages.onboarding.guides.concept.productVariants;

const goTo = (name: string) => fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });

describe('ProductModelExplainer', () => {
  it('has the two tabs, in order, and starts on the simple product', () => {
    render(<ProductModelExplainer />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([model.tabSimple, model.tabVariants]);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(simple.product)).toBeTruthy();
    expect(screen.queryByText(variants.product)).toBeNull();
  });

  it('the second tab swaps the diagram for the one with variants', () => {
    render(<ProductModelExplainer />);
    goTo(model.tabVariants);
    expect(screen.getByRole('tab', { name: model.tabVariants }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(variants.product)).toBeTruthy();
    expect(screen.getByText(variants.variant2.name)).toBeTruthy();
    expect(screen.queryByText(simple.product)).toBeNull();
  });

  it('goes back to the first tab', () => {
    render(<ProductModelExplainer />);
    goTo(model.tabVariants);
    goTo(model.tabSimple);
    expect(screen.getByText(simple.variantBadge)).toBeTruthy();
    expect(screen.queryByText(variants.variantsBadge)).toBeNull();
  });

  it('each tab has a hint per element and square corners', () => {
    render(<ProductModelExplainer />);
    expect(screen.getByText(simple.productHint)).toBeTruthy();
    expect(screen.getByText(simple.variantHint)).toBeTruthy();
    expect(screen.getByText(simple.product).closest('.rounded-none')).toBeTruthy();
    goTo(model.tabVariants);
    expect(screen.getByText(variants.productHint)).toBeTruthy();
    expect(screen.getByText(variants.variantsHint)).toBeTruthy();
    expect(screen.getByText(variants.product).closest('.rounded-none')).toBeTruthy();
  });
});
