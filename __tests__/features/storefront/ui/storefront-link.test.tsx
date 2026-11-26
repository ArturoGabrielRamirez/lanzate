/**
 * StorefrontLink Tests
 *
 * Verifies the variants, that `external` renders a plain anchor, that `muted` uses the shared
 * muted color, and that `plain` leaves the color to its surroundings.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontLink } from '@/features/storefront/components/ui/storefront-link';
import {
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontLink', () => {
  it('is an underline-on-hover text link in the store text color by default', () => {
    render(<StorefrontLink href="/s/shop/my-orders">My orders</StorefrontLink>);

    const link = screen.getByRole('link', { name: 'My orders' });
    expect(link.getAttribute('data-slot')).toBe('storefront-link');
    expect(link.className).toContain('hover:underline');
    expect(link.style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('keeps the href of the app route', () => {
    render(<StorefrontLink href="/s/shop/profile">Profile</StorefrontLink>);

    expect(screen.getByRole('link', { name: 'Profile' }).getAttribute('href')).toContain('/s/shop/profile');
  });

  it('gives the nav variant padding and a hover fill', () => {
    render(
      <StorefrontLink href="/s/shop" variant="nav">
        Home
      </StorefrontLink>,
    );

    const link = screen.getByRole('link', { name: 'Home' });
    expect(link.className).toContain('px-3');
    expect(link.className).toContain('hover:bg-');
  });

  it('paints a muted text link with the shared muted color', () => {
    // `external` renders a plain anchor: the locale-aware Link needs the intl provider, which a
    // bare server render does not have, and the color logic is the same for both.
    const html = renderToStaticMarkup(
      <StorefrontLink href="/s/shop/withdrawal" muted external>
        Withdrawal
      </StorefrontLink>,
    );

    expect(html).toContain(`color:${STOREFRONT_MUTED_TEXT_COLOR}`);
  });

  it('leaves the color alone in the plain variant', () => {
    render(
      <StorefrontLink href="/s/shop" variant="plain" className="flex items-center gap-2">
        Shop
      </StorefrontLink>,
    );

    const link = screen.getByRole('link', { name: 'Shop' });
    expect(link.style.color).toBe('');
    expect(link.className).toContain('flex');
  });

  it('renders a plain anchor with external', () => {
    render(
      <StorefrontLink href="https://example.com/terms" external target="_blank" rel="noopener noreferrer">
        Terms
      </StorefrontLink>,
    );

    const link = screen.getByRole('link', { name: 'Terms' });
    expect(link.getAttribute('href')).toBe('https://example.com/terms');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('lets style override the color', () => {
    render(
      <StorefrontLink href="/s/shop" style={{ color: 'red' }}>
        Red
      </StorefrontLink>,
    );

    expect(screen.getByRole('link', { name: 'Red' }).style.color).toBe('red');
  });
});
