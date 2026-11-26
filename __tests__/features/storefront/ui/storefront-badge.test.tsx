/**
 * StorefrontBadge Tests
 *
 * Verifies the theme variants paint with the store's colors, the status variants use fixed status
 * colors, the sizes change the text size, and className and style are merged.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontBadge } from '@/features/storefront/components/ui/storefront-badge';
import {
  STOREFRONT_PRIMARY_COLOR,
  STOREFRONT_SOFT_FILL_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontBadge', () => {
  it('paints the default variant with the store primary color', () => {
    render(<StorefrontBadge>New</StorefrontBadge>);

    expect(screen.getByText('New').style.backgroundColor).toBe(STOREFRONT_PRIMARY_COLOR);
  });

  it('paints the secondary variant with a soft fill of the text color', () => {
    const html = renderToStaticMarkup(<StorefrontBadge variant="secondary">Pending</StorefrontBadge>);

    expect(html).toContain(`background-color:${STOREFRONT_SOFT_FILL_COLOR}`);
  });

  it('uses fixed status colors for destructive and success', () => {
    render(
      <>
        <StorefrontBadge variant="destructive">Failed</StorefrontBadge>
        <StorefrontBadge variant="success">Paid</StorefrontBadge>
      </>,
    );

    const failed = screen.getByText('Failed');
    const paid = screen.getByText('Paid');
    expect(failed.className).toContain('bg-destructive');
    expect(failed.style.backgroundColor).toBe('');
    expect(paid.className).toContain('bg-emerald-600');
    expect(paid.style.backgroundColor).toBe('');
  });

  it('changes the text size with `size`', () => {
    render(
      <>
        <StorefrontBadge size="sm">Small</StorefrontBadge>
        <StorefrontBadge>Medium</StorefrontBadge>
      </>,
    );

    expect(screen.getByText('Small').className).toContain('text-2xs');
    expect(screen.getByText('Medium').className).toContain('text-xs');
  });

  it('merges className and lets style override the theme color', () => {
    render(
      <StorefrontBadge className="absolute" style={{ backgroundColor: 'black' }}>
        Count
      </StorefrontBadge>,
    );

    const badge = screen.getByText('Count');
    expect(badge.className).toContain('absolute');
    expect(badge.style.backgroundColor).toBe('black');
  });
});
