/**
 * ConceptExplainer, variant storeBranch (first-time guidance; the store model diagram)
 * The store on top and, hanging from it side by side, the branch (six spots, "Principal") and the
 * cash register ("Opcional", with its sample register). A short tour lights each part with its hint;
 * hovering, focusing or tapping a card or a spot stops it and explains that one. The register switch
 * only changes the example. With reduced motion nothing moves by itself.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';
import { STORE_MODEL_STEP_MS } from '@/features/onboarding/guides/constants/store-model-diagram.constants';
import messages from '@/messages/es.json';

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  cleanup();
  window.matchMedia = originalMatchMedia;
});

const c = messages.onboarding.guides.concept.storeBranch;
const ITEM_KEYS = ['address', 'hours', 'stock', 'delivery', 'pickup', 'counter'] as const;

/** The card that holds a text: the closest square-cornered surface. */
const cardOf = (text: string) => screen.getAllByText(text)[0]?.closest('.rounded-none') as HTMLElement;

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

describe('ConceptExplainer storeBranch', () => {
  it('the store card has its name and URL; the branch and the register have their own badge', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    expect(screen.getByText(c.customersTag)).toBeTruthy();
    expect(cardOf(c.storeUrl).textContent).toContain(c.store);

    const branch = cardOf(c.branchSubtitle);
    expect(branch.textContent).toContain(c.mainBadge);
    expect(branch.textContent).not.toContain(c.optionalBadge);

    const register = cardOf(c.registerSubtitle);
    expect(register.textContent).toContain(c.optionalBadge);
    expect(register.textContent).not.toContain(c.mainBadge);
    expect(screen.getAllByText(c.mainBadge)).toHaveLength(1);
    expect(screen.getAllByText(c.optionalBadge)).toHaveLength(1);
  });

  it('branch and register are side by side (two columns), not the register inside the branch', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    const branch = cardOf(c.branchSubtitle);
    const register = cardOf(c.registerSubtitle);
    expect(branch.contains(register)).toBe(false);
    expect(branch.parentElement).toBe(register.parentElement);
    expect(branch.parentElement?.className).toMatch(/grid-cols-\[1\.55fr_1fr\]/);
  });

  it('the branch has an even number of spots (six, in a three-column grid), the counter marked "Siempre"', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    const branch = cardOf(c.branchSubtitle);
    for (const key of ITEM_KEYS) expect(branch.textContent).toContain(c.items[key].name);
    const grid = branch.querySelector('.grid-cols-3') as HTMLElement;
    expect(grid.children).toHaveLength(6);
    expect(grid.children.length % 2).toBe(0);
    expect(grid.lastElementChild?.textContent).toContain(c.items.counter.always);
  });

  it('the register shows the sample register: opening, sales, supplier and what should be there', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    const register = cardOf(c.registerSubtitle);
    for (const label of Object.values(c.ledger)) expect(register.textContent).toContain(label);
    // 20.000 + 8.500 - 3.000
    expect(register.textContent).toMatch(/25\.500/);
  });

  it('the tour starts on the store, with its hint', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    expect(screen.getByText(c.storeHint)).toBeTruthy();
  });

  it('the tour moves on to the branch by itself', async () => {
    render(<ConceptExplainer variant="storeBranch" />);
    await waitFor(() => expect(screen.getByText(c.branchHint)).toBeTruthy(), { timeout: STORE_MODEL_STEP_MS.store + 1000 });
  }, STORE_MODEL_STEP_MS.store + 3000);

  it('hovering a card stops the tour on it and dims the other two', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    fireEvent.mouseEnter(cardOf(c.registerSubtitle));
    expect(screen.getByText(c.registerHint)).toBeTruthy();
    expect(cardOf(c.registerSubtitle).className).not.toContain('opacity-40');
    expect(cardOf(c.branchSubtitle).className).toContain('opacity-40');
    expect(cardOf(c.storeUrl).className).toContain('opacity-40');
  });

  it('hovering a spot of the branch explains that spot; leaving it goes back to the branch', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    const branch = cardOf(c.branchSubtitle);
    fireEvent.mouseEnter(branch);
    const counter = screen.getByText(c.items.counter.name).parentElement as HTMLElement;
    fireEvent.mouseEnter(counter);
    expect(screen.getByText(c.items.counter.hint)).toBeTruthy();
    fireEvent.mouseLeave(counter);
    expect(screen.getByText(c.branchHint)).toBeTruthy();
  });

  it('cards and spots can be reached with the keyboard and focusing one explains it', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    const stock = screen.getByText(c.items.stock.name).parentElement as HTMLElement;
    expect(stock.getAttribute('tabindex')).toBe('0');
    expect(cardOf(c.branchSubtitle).getAttribute('tabindex')).toBe('0');
    act(() => stock.focus());
    expect(screen.getByText(c.items.stock.hint)).toBeTruthy();
  });

  it('turning the register off: dashed card, the "without a register" hint, and the counter still sells', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    const toggle = screen.getByRole('switch', { name: c.registerToggle });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(cardOf(c.registerSubtitle).className).toContain('border-dashed');
    fireEvent.mouseEnter(cardOf(c.registerSubtitle));
    expect(screen.getByText(c.registerOffHint)).toBeTruthy();
    expect(c.registerOffHint.toLowerCase()).toContain('mostrador');
  });

  it('with reduced motion nothing is dimmed and the hint invites to explore', () => {
    preferReducedMotion();
    render(<ConceptExplainer variant="storeBranch" />);
    expect(screen.getByText(c.exploreHint)).toBeTruthy();
    for (const text of [c.storeUrl, c.branchSubtitle, c.registerSubtitle]) {
      expect(cardOf(text).className).not.toContain('opacity-40');
    }
  });
});

const p = messages.onboarding.guides.concept.productVariants;

describe('ConceptExplainer productVariants (stage 4)', () => {
  const NAMES = [p.product, p.variantsBadge, p.variant1.name, p.variant2.name, p.variant3.name];
  const HINTS = [p.productHint, p.variantsHint, p.variant1.detail, p.variant2.detail, p.variant3.detail];

  it('names (product, variants badge, three variants) and one hint per element', () => {
    render(<ConceptExplainer variant="productVariants" />);
    for (const label of [...NAMES, ...HINTS]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('shows the product hint and a variant', () => {
    render(<ConceptExplainer variant="productVariants" />);
    expect(screen.getByText(p.productHint)).toBeTruthy();
    expect(screen.getByText(p.variant2.name)).toBeTruthy();
  });

  it('the three variants are list items, each with its price and stock detail', () => {
    const { container } = render(<ConceptExplainer variant="productVariants" />);
    const items = [...container.querySelectorAll('li')];
    expect(items).toHaveLength(3);
    expect(items.map((li) => li.textContent)).toEqual([
      `${p.variant1.name}${p.variant1.detail}`,
      `${p.variant2.name}${p.variant2.detail}`,
      `${p.variant3.name}${p.variant3.detail}`,
    ]);
  });

  it('the product and variants surfaces have square corners', () => {
    render(<ConceptExplainer variant="productVariants" />);
    const productBox = screen.getByText(p.product).closest('.rounded-none');
    expect(productBox).toBeTruthy();
    expect(productBox?.textContent).toContain(p.productHint);
    const variantsBox = screen.getByText(p.variantsHint).closest('.rounded-none');
    expect(variantsBox).toBeTruthy();
    expect(variantsBox?.textContent).toContain(p.variantsHint);
    expect(variantsBox?.textContent).toContain(p.variant3.detail);
  });

  it('the new variant does not change storeBranch (and the two do not mix)', () => {
    const { unmount } = render(<ConceptExplainer variant="storeBranch" />);
    expect(screen.getByText(c.storeHint)).toBeTruthy();
    expect(screen.queryByText(p.product)).toBeNull();
    unmount();
    render(<ConceptExplainer variant="productVariants" />);
    expect(screen.queryByText(c.storeHint)).toBeNull();
    expect(screen.queryByText(c.mainBadge)).toBeNull();
  });
});

const sp = messages.onboarding.guides.concept.productSimple;

describe('ConceptExplainer productSimple', () => {
  it('product, its single variant and one hint per element', () => {
    render(<ConceptExplainer variant="productSimple" />);
    for (const label of [sp.product, sp.productHint, sp.variantBadge, sp.variantHint, sp.variantName, sp.variantDetail]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('shows the variant hint', () => {
    render(<ConceptExplainer variant="productSimple" />);
    expect(screen.getByText(sp.variantHint)).toBeTruthy();
  });

  it('there is a single variant (no list of variants), and it says Lanzate creates it by itself', () => {
    const { container } = render(<ConceptExplainer variant="productSimple" />);
    expect(container.querySelectorAll('li')).toHaveLength(0);
    expect(sp.variantHint.toLowerCase()).toContain('lanzate');
  });

  it('the product and variant surfaces have square corners', () => {
    render(<ConceptExplainer variant="productSimple" />);
    const productBox = screen.getByText(sp.product).closest('.rounded-none');
    expect(productBox).toBeTruthy();
    expect(productBox?.textContent).toContain(sp.productHint);
    const variantBox = screen.getByText(sp.variantHint).closest('.rounded-none');
    expect(variantBox).toBeTruthy();
    expect(variantBox?.textContent).toContain(sp.variantDetail);
  });

  it('does not mix with productVariants or storeBranch', () => {
    render(<ConceptExplainer variant="productSimple" />);
    expect(screen.queryByText(p.product)).toBeNull();
    expect(screen.queryByText(p.variantsBadge)).toBeNull();
    expect(screen.queryByText(c.branchHint)).toBeNull();
  });
});
