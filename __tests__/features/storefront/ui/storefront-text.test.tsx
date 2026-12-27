/**
 * StorefrontText Tests
 *
 * Verifies the store's text: it paints with the store's text color (not the app's palette),
 * `muted` uses the single shared muted color, and the style prop still wins.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontText } from '@/features/storefront/components/ui/storefront-text';
import {
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontText', () => {
  it('renders a paragraph with the store text color', () => {
    render(<StorefrontText>Hello</StorefrontText>);

    const text = screen.getByText('Hello');
    expect(text.tagName).toBe('P');
    expect(text.style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('uses the muted color when muted', () => {
    const html = renderToStaticMarkup(<StorefrontText muted>Soft</StorefrontText>);

    expect(html).toContain(`color:${STOREFRONT_MUTED_TEXT_COLOR}`);
  });

  it('lets the style prop override the color', () => {
    render(<StorefrontText style={{ color: 'red' }}>Red</StorefrontText>);

    expect(screen.getByText('Red').style.color).toBe('red');
  });

  it('applies the size classes and merges className', () => {
    render(
      <StorefrontText size="sm" className="mt-2">
        Small
      </StorefrontText>,
    );

    const text = screen.getByText('Small');
    expect(text.className).toContain('text-sm');
    expect(text.className).toContain('mt-2');
  });

  it('adds no margin of its own in any size', () => {
    render(
      <>
        <StorefrontText>first</StorefrontText>
        <StorefrontText>second</StorefrontText>
        <StorefrontText size="sm">small</StorefrontText>
      </>,
    );

    for (const text of ['first', 'second', 'small']) {
      expect(screen.getByText(text).className).not.toMatch(/mt-|first-child/);
    }
  });

  it('lets the caller set the margin it wants', () => {
    render(
      <>
        <StorefrontText>first</StorefrontText>
        <StorefrontText className="mt-1">second</StorefrontText>
      </>,
    );

    expect(screen.getByText('second').className).toContain('mt-1');
  });

  it('renders the element given in `as` and forwards attributes', () => {
    render(
      <StorefrontText as="span" role="alert">
        Alert
      </StorefrontText>,
    );

    expect(screen.getByRole('alert').tagName).toBe('SPAN');
  });
});
