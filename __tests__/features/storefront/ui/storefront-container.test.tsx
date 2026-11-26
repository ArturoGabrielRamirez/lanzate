/**
 * StorefrontContainer Tests
 *
 * Verifies the outer box (side padding) and the inner centered box, and that each takes its own
 * className.
 */

import { describe, expect, it } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';

describe('StorefrontContainer', () => {
  it('wraps its children in the outer and the inner box', () => {
    const { container } = render(
      <StorefrontContainer>
        <span>content</span>
      </StorefrontContainer>,
    );

    const outer = container.firstElementChild as HTMLElement;
    const inner = outer.firstElementChild as HTMLElement;
    expect(outer.className).toContain('px-4');
    expect(inner.className).toContain('container');
    expect(inner.className).toContain('mx-auto');
    expect(screen.getByText('content').parentElement).toBe(inner);
  });

  it('applies className to the outer box and innerClassName to the inner one', () => {
    const { container } = render(
      <StorefrontContainer className="bg-x" innerClassName="py-10">
        <span>content</span>
      </StorefrontContainer>,
    );

    const outer = container.firstElementChild as HTMLElement;
    expect(outer.className).toContain('bg-x');
    expect((outer.firstElementChild as HTMLElement).className).toContain('py-10');
  });

  it('renders the outer box as the element given in `as`', () => {
    const { container } = render(
      <StorefrontContainer as="section">
        <span>content</span>
      </StorefrontContainer>,
    );

    expect((container.firstElementChild as HTMLElement).tagName).toBe('SECTION');
  });
});
