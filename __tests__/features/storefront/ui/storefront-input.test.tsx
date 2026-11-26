/**
 * StorefrontInput Tests
 *
 * Verifies the plain input paints with the store's surface, border and radius, keeps the
 * input's own behavior, and does not fall back on the app's palette for its placeholder and
 * focus.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontInput } from '@/features/storefront/components/ui/storefront-input';
import {
  STOREFRONT_BACKGROUND_COLOR,
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontInput', () => {
  it('paints with the store background and text color', () => {
    render(<StorefrontInput aria-label="Search" />);

    const input = screen.getByRole('textbox', { name: 'Search' });
    expect(input.style.backgroundColor).toBe(STOREFRONT_BACKGROUND_COLOR);
    expect(input.style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(input.getAttribute('data-slot')).toBe('storefront-input');
  });

  it('has a border a little stronger than a hairline', () => {
    const html = renderToStaticMarkup(<StorefrontInput aria-label="Search" />);

    expect(html).toContain(`border-color:${STOREFRONT_FIELD_BORDER_COLOR}`);
  });

  it('follows the store radius and merges className', () => {
    render(<StorefrontInput aria-label="Search" className="pl-9" />);

    const input = screen.getByRole('textbox', { name: 'Search' });
    expect(input.className).toContain('rounded-[var(--sf-radius,0.75rem)]');
    expect(input.className).toContain('pl-9');
  });

  it('uses the store colors for the placeholder and the focus, not the app ones', () => {
    render(<StorefrontInput aria-label="Search" placeholder="Search products" />);

    const input = screen.getByPlaceholderText('Search products');
    expect(input.className).toContain('placeholder:text-[color:color-mix(in_srgb,var(--sf-text)');
    expect(input.className).toContain('focus-visible:border-[color:var(--sf-primary)]');
  });

  it('keeps the behavior of an input', () => {
    let value = '';
    render(<StorefrontInput aria-label="Search" onChange={(e) => (value = e.target.value)} />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Search' }), { target: { value: 'lamp' } });

    expect(value).toBe('lamp');
  });

  it('lets style override the surface', () => {
    render(<StorefrontInput aria-label="Search" style={{ backgroundColor: 'white' }} />);

    expect(screen.getByRole('textbox', { name: 'Search' }).style.backgroundColor).toBe('white');
  });
});
