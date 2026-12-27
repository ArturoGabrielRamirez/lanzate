/**
 * StorefrontTitle Tests
 *
 * Verifies the heading level follows the size unless `as` says otherwise, that it takes the
 * store's text color and that it has no bottom border (the app's Title needs `border-none`).
 */

import { describe, expect, it } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontTitle } from '@/features/storefront/components/ui/storefront-title';
import { STOREFRONT_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

describe('StorefrontTitle', () => {
  it.each([
    ['hero', 'H1'],
    ['lg', 'H2'],
    ['md', 'H3'],
    ['sm', 'H4'],
    ['xs', 'H5'],
  ] as const)('renders size %s as %s', (size, tag) => {
    render(<StorefrontTitle size={size}>Title</StorefrontTitle>);

    expect(screen.getByText('Title').tagName).toBe(tag);
  });

  it('defaults to a level 3 heading', () => {
    render(<StorefrontTitle>Default</StorefrontTitle>);

    expect(screen.getByRole('heading', { level: 3 })).toBeTruthy();
  });

  it('uses `as` instead of the level of the size', () => {
    render(
      <StorefrontTitle as="h1" size="lg">
        Page
      </StorefrontTitle>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Page');
  });

  it('takes the store text color and carries no border or bottom padding', () => {
    render(<StorefrontTitle size="lg">Plain</StorefrontTitle>);

    const title = screen.getByText('Plain');
    expect(title.style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(title.className).not.toContain('border-b');
    expect(title.className).not.toContain('pb-2');
  });

  it('merges className over the size classes', () => {
    render(
      <StorefrontTitle size="lg" className="mb-6">
        Spaced
      </StorefrontTitle>,
    );

    const title = screen.getByText('Spaced');
    expect(title.className).toContain('mb-6');
    expect(title.className).not.toContain('mb-1');
  });
});
