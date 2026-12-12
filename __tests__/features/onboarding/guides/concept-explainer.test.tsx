/**
 * ConceptExplainer, variant storeBranch (first-time guidance, stages 3 and 3b)
 * Both sizes show the names, the three hints and the "Principal" / "Opcional" badges; the three boxes
 * (store -> branch -> register) are stacked in one column, with square corners.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ConceptExplainer } from '@/features/onboarding/guides/components/concept-explainer';
import messages from '@/messages/es.json';

afterEach(cleanup);

const c = messages.onboarding.guides.concept.storeBranch;

describe('ConceptExplainer storeBranch', () => {
  it('full: names, "Principal" and "Opcional" badges and the hints', () => {
    render(<ConceptExplainer variant="storeBranch" size="full" />);
    for (const label of [c.store, c.branch, c.register, c.mainBadge, c.optionalBadge, c.branchHint, c.registerHint]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('full is the default size', () => {
    render(<ConceptExplainer variant="storeBranch" />);
    expect(screen.getByText(c.branchHint)).toBeTruthy();
  });

  it('compact: names, badge and the three hints (same content as full)', () => {
    render(<ConceptExplainer variant="storeBranch" size="compact" />);
    for (const label of [c.store, c.branch, c.register, c.mainBadge, c.optionalBadge, c.storeHint, c.branchHint, c.registerHint]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('full also shows the store hint', () => {
    render(<ConceptExplainer variant="storeBranch" size="full" />);
    expect(screen.getByText(c.storeHint)).toBeTruthy();
  });

  it.each(['full', 'compact'] as const)('%s: the store, branch and register surfaces have square corners', (size) => {
    render(<ConceptExplainer variant="storeBranch" size={size} />);
    for (const label of [c.store, c.branch, c.register]) {
      const surface = screen.getByText(label).closest('.rounded-none');
      expect(surface).toBeTruthy();
      // The surface that holds the name also holds its hint, so it is the drawn box.
      expect(surface?.textContent).toContain(
        label === c.store ? c.storeHint : label === c.branch ? c.branchHint : c.registerHint,
      );
    }
  });

  it.each(['full', 'compact'] as const)('%s: three boxes in one column with an arrow between each pair (no two-column grid)', (size) => {
    const { container } = render(<ConceptExplainer variant="storeBranch" size={size} />);
    const column = container.firstElementChild as HTMLElement;
    expect(column.classList.contains('flex-col')).toBe(true);
    expect(column.className).not.toMatch(/grid-cols/);
    const boxes = [...column.children].filter((el) => el.classList.contains('rounded-none'));
    expect(boxes).toHaveLength(3);
    expect(boxes.map((box) => box.textContent)).toEqual([
      expect.stringContaining(c.store),
      expect.stringContaining(c.branch),
      expect.stringContaining(c.register),
    ]);
    const arrows = [...column.children].filter((el) => el.tagName.toLowerCase() === 'svg');
    expect(arrows).toHaveLength(2);
    // arrow, box order: box, arrow, box, arrow, box
    expect([...column.children].map((el) => (el.tagName.toLowerCase() === 'svg' ? 'arrow' : 'box'))).toEqual(['box', 'arrow', 'box', 'arrow', 'box']);
  });

  it('the "Principal" badge is in the branch box and the "Opcional" badge in the register box (and not elsewhere)', () => {
    render(<ConceptExplainer variant="storeBranch" size="full" />);
    const boxOf = (name: string) => screen.getByText(name).closest('.rounded-none');
    expect(boxOf(c.branch)?.textContent).toContain(c.mainBadge);
    expect(boxOf(c.branch)?.textContent).not.toContain(c.optionalBadge);
    expect(boxOf(c.register)?.textContent).toContain(c.optionalBadge);
    expect(boxOf(c.register)?.textContent).not.toContain(c.mainBadge);
    expect(boxOf(c.store)?.textContent).not.toContain(c.mainBadge);
    expect(boxOf(c.store)?.textContent).not.toContain(c.optionalBadge);
    expect(screen.getAllByText(c.mainBadge)).toHaveLength(1);
    expect(screen.getAllByText(c.optionalBadge)).toHaveLength(1);
  });

  it('the register hint says it is optional', () => {
    expect(c.registerHint.toLowerCase()).toContain('opcional');
  });
});

const p = messages.onboarding.guides.concept.productVariants;

describe('ConceptExplainer productVariants (stage 4)', () => {
  const NAMES = [p.product, p.variantsBadge, p.variant1.name, p.variant2.name, p.variant3.name];
  const HINTS = [p.productHint, p.variantsHint, p.variant1.detail, p.variant2.detail, p.variant3.detail];

  it.each(['full', 'compact'] as const)('%s: names (product, variants badge, three variants) and one hint per element', (size) => {
    render(<ConceptExplainer variant="productVariants" size={size} />);
    for (const label of [...NAMES, ...HINTS]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('full is the default size and shows the same content', () => {
    render(<ConceptExplainer variant="productVariants" />);
    expect(screen.getByText(p.productHint)).toBeTruthy();
    expect(screen.getByText(p.variant2.name)).toBeTruthy();
  });

  it('the three variants are list items, each with its price and stock detail', () => {
    const { container } = render(<ConceptExplainer variant="productVariants" size="compact" />);
    const items = [...container.querySelectorAll('li')];
    expect(items).toHaveLength(3);
    expect(items.map((li) => li.textContent)).toEqual([
      `${p.variant1.name}${p.variant1.detail}`,
      `${p.variant2.name}${p.variant2.detail}`,
      `${p.variant3.name}${p.variant3.detail}`,
    ]);
  });

  it.each(['full', 'compact'] as const)('%s: the product and variants surfaces have square corners', (size) => {
    render(<ConceptExplainer variant="productVariants" size={size} />);
    const productBox = screen.getByText(p.product).closest('.rounded-none');
    expect(productBox).toBeTruthy();
    expect(productBox?.textContent).toContain(p.productHint);
    const variantsBox = screen.getByText(p.variantsHint).closest('.rounded-none');
    expect(variantsBox).toBeTruthy();
    expect(variantsBox?.textContent).toContain(p.variantsHint);
    expect(variantsBox?.textContent).toContain(p.variant3.detail);
  });

  it('the new variant does not change storeBranch (and the two do not mix)', () => {
    const { unmount } = render(<ConceptExplainer variant="storeBranch" size="full" />);
    expect(screen.getByText(c.branchHint)).toBeTruthy();
    expect(screen.queryByText(p.product)).toBeNull();
    unmount();
    render(<ConceptExplainer variant="productVariants" size="full" />);
    expect(screen.queryByText(c.branchHint)).toBeNull();
    expect(screen.queryByText(c.mainBadge)).toBeNull();
  });
});

const sp = messages.onboarding.guides.concept.productSimple;

describe('ConceptExplainer productSimple', () => {
  it.each(['full', 'compact'] as const)('%s: product, its single variant and one hint per element', (size) => {
    render(<ConceptExplainer variant="productSimple" size={size} />);
    for (const label of [sp.product, sp.productHint, sp.variantBadge, sp.variantHint, sp.variantName, sp.variantDetail]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('full is the default size', () => {
    render(<ConceptExplainer variant="productSimple" />);
    expect(screen.getByText(sp.variantHint)).toBeTruthy();
  });

  it('there is a single variant (no list of variants), and it says Lanzate creates it by itself', () => {
    const { container } = render(<ConceptExplainer variant="productSimple" size="compact" />);
    expect(container.querySelectorAll('li')).toHaveLength(0);
    expect(sp.variantHint.toLowerCase()).toContain('lanzate');
  });

  it.each(['full', 'compact'] as const)('%s: the product and variant surfaces have square corners', (size) => {
    render(<ConceptExplainer variant="productSimple" size={size} />);
    const productBox = screen.getByText(sp.product).closest('.rounded-none');
    expect(productBox).toBeTruthy();
    expect(productBox?.textContent).toContain(sp.productHint);
    const variantBox = screen.getByText(sp.variantHint).closest('.rounded-none');
    expect(variantBox).toBeTruthy();
    expect(variantBox?.textContent).toContain(sp.variantDetail);
  });

  it('does not mix with productVariants or storeBranch', () => {
    render(<ConceptExplainer variant="productSimple" size="full" />);
    expect(screen.queryByText(p.product)).toBeNull();
    expect(screen.queryByText(p.variantsBadge)).toBeNull();
    expect(screen.queryByText(c.branchHint)).toBeNull();
  });
});
