/**
 * StorefrontSeparator Tests
 *
 * Verifies the divider uses the store's border color, keeps the orientation and lets style
 * override the color.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render } from '@/__tests__/helpers/render-with-intl';
import { StorefrontSeparator } from '@/features/storefront/components/ui/storefront-separator';
import { STOREFRONT_BORDER_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

const SELECTOR = '[data-slot="storefront-separator"]';

describe('StorefrontSeparator', () => {
  it('is a horizontal divider', () => {
    const { container } = render(<StorefrontSeparator />);

    const separator = container.querySelector(SELECTOR) as HTMLElement;
    expect(separator.getAttribute('data-orientation')).toBe('horizontal');
  });

  it('is painted with the store border color', () => {
    const html = renderToStaticMarkup(<StorefrontSeparator />);

    expect(html).toContain(`background-color:${STOREFRONT_BORDER_COLOR}`);
  });

  it('supports the vertical orientation', () => {
    const { container } = render(<StorefrontSeparator orientation="vertical" />);

    const separator = container.querySelector(SELECTOR) as HTMLElement;
    expect(separator.getAttribute('data-orientation')).toBe('vertical');
  });

  it('lets style override the color', () => {
    const { container } = render(<StorefrontSeparator style={{ backgroundColor: 'red' }} />);

    const separator = container.querySelector(SELECTOR) as HTMLElement;
    expect(separator.style.backgroundColor).toBe('red');
  });
});
