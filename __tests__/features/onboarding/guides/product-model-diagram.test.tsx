/**
 * ProductModelDiagram (first-time guidance; the product model diagram)
 * The product card (what the customer sees) and, below it, the variants (what is sold and counted in
 * stock). The tour starts as a simple product, with a single variant and no options on the card; then the
 * size and the color show up one at a time and split it. Hovering, focusing or tapping the product or a
 * variant stops the tour and explains it. With reduced motion it starts in manual mode: the options are
 * shown and turning them on and off rebuilds the variants.
 */

import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { formatMoney } from '@/features/global/utils/format-money';
import { ProductModelDiagram } from '@/features/onboarding/guides/components/product-model-diagram';
import {
  PRODUCT_MODEL_PRICE,
  PRODUCT_MODEL_PRICE_M_BLUE,
  PRODUCT_MODEL_STEP_MS,
} from '@/features/onboarding/guides/constants/product-model-diagram.constants';
import messages from '@/messages/es.json';

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  cleanup();
  window.matchMedia = originalMatchMedia;
});

const p = messages.onboarding.guides.concept.productModel;

/** The card that holds a text: the product card or a variant box (both focusable, to explain themselves). */
const cardOf = (text: string) => screen.getAllByText(text)[0]?.closest('[tabindex="0"]') as HTMLElement;
const optionButton = (label: string) => screen.queryByRole('button', { name: label });

function preferReducedMotion() {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

describe('ProductModelDiagram, the tour', () => {
  it('starts on the product card, with its hint, as a simple product: one variant, made by Lanzate', () => {
    render(<ProductModelDiagram />);
    expect(screen.getByText(p.customersTag)).toBeTruthy();
    expect(screen.getByText(p.shelfTag)).toBeTruthy();
    expect(cardOf(p.productDescription).textContent).toContain(p.product);
    expect(cardOf(p.productDescription).textContent).toContain(p.productBadge);
    expect(screen.getByText(p.productHint)).toBeTruthy();
    expect(screen.getAllByText('1 variante').length).toBeGreaterThan(0);
    expect(screen.getAllByText(p.singleVariant).length).toBeGreaterThan(0);
    expect(screen.getByText(p.createdByLanzate)).toBeTruthy();
  });

  it('at first the product has no options: the size and color chips are not there yet', () => {
    render(<ProductModelDiagram />);
    expect(optionButton(p.options.size.off)).toBeNull();
    expect(optionButton(p.options.color.off)).toBeNull();
    expect(optionButton(p.options.size.on)).toBeNull();
  });

  it('the product card has no stock; the single variant has its price and its stock', () => {
    render(<ProductModelDiagram />);
    expect(cardOf(p.productDescription).textContent).not.toContain('en stock');
    const single = cardOf(p.createdByLanzate);
    expect(single.textContent).toContain(formatMoney(PRODUCT_MODEL_PRICE));
    expect(single.textContent).toContain('en stock');
  });

  it('moves on to the simple product (its single variant) by itself', async () => {
    render(<ProductModelDiagram />);
    await waitFor(() => expect(screen.getByText(p.simpleHint)).toBeTruthy(), { timeout: PRODUCT_MODEL_STEP_MS.product + 1000 });
  }, PRODUCT_MODEL_STEP_MS.product + 3000);

  it('hovering a variant stops the tour on it: its own price and stock, the product card dimmed', () => {
    render(<ProductModelDiagram />);
    fireEvent.mouseEnter(cardOf(p.createdByLanzate));
    expect(screen.getByText(/La variante que Lanzate creó sola/)).toBeTruthy();
    expect(cardOf(p.productDescription).className).toContain('opacity-40');
    expect(cardOf(p.createdByLanzate).className).not.toContain('opacity-40');
  });

  it('focusing the product card explains it and dims the variants; leaving resumes', () => {
    render(<ProductModelDiagram />);
    const product = cardOf(p.productDescription);
    fireEvent.focus(product);
    expect(screen.getByText(p.productHint)).toBeTruthy();
    expect(cardOf(p.createdByLanzate).className).toContain('opacity-40');
    fireEvent.blur(product);
    expect(product.getAttribute('tabindex')).toBe('0');
  });
});

describe('ProductModelDiagram, manual mode (reduced motion)', () => {
  it('shows both options turned off and invites to tap them; nothing is dimmed', () => {
    preferReducedMotion();
    render(<ProductModelDiagram />);
    expect(optionButton(p.options.size.off)?.getAttribute('aria-pressed')).toBe('false');
    expect(optionButton(p.options.color.off)?.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(p.idleSimpleHint)).toBeTruthy();
    expect(cardOf(p.productDescription).className).not.toContain('opacity-40');
  });

  it('turning the size on splits the single variant into one per size', () => {
    preferReducedMotion();
    render(<ProductModelDiagram />);
    fireEvent.click(optionButton(p.options.size.off)!);
    expect(optionButton(p.options.size.on)?.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getAllByText('2 variantes').length).toBeGreaterThan(0);
    expect(screen.getByText('S')).toBeTruthy();
    expect(screen.getByText('M')).toBeTruthy();
    expect(screen.queryByText(p.createdByLanzate)).toBeNull();
  });

  it('size and color: one variant per combination (2 x 2), each with its own price', () => {
    preferReducedMotion();
    render(<ProductModelDiagram />);
    fireEvent.click(optionButton(p.options.size.off)!);
    fireEvent.click(optionButton(p.options.color.off)!);
    expect(screen.getAllByText('4 variantes').length).toBeGreaterThan(0);
    for (const label of ['S · Rojo', 'S · Azul', 'M · Rojo', 'M · Azul']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(cardOf('M · Azul').textContent).toContain(formatMoney(PRODUCT_MODEL_PRICE_M_BLUE));
    expect(cardOf('S · Rojo').textContent).toContain(formatMoney(PRODUCT_MODEL_PRICE));
  });

  it('turning the options off again goes back to the single variant', () => {
    preferReducedMotion();
    render(<ProductModelDiagram />);
    fireEvent.click(optionButton(p.options.color.off)!);
    expect(screen.getAllByText('2 variantes').length).toBeGreaterThan(0);
    expect(screen.getByText('Rojo')).toBeTruthy();
    fireEvent.click(optionButton(p.options.color.on)!);
    expect(screen.getAllByText('1 variante').length).toBeGreaterThan(0);
    expect(screen.getByText(p.createdByLanzate)).toBeTruthy();
  });

  it('pointing at a variant names it, with its price and stock', () => {
    preferReducedMotion();
    render(<ProductModelDiagram />);
    fireEvent.click(optionButton(p.options.size.off)!);
    fireEvent.mouseEnter(cardOf('M'));
    expect(screen.getByText(/Su propio precio/).textContent).toContain(formatMoney(PRODUCT_MODEL_PRICE));
    expect(cardOf('S').className).toContain('opacity-40');
  });
});
