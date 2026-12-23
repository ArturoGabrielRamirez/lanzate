/**
 * StorefrontList Tests
 *
 * Verifies the element and marker follow `ordered` and `plain`, that the text takes the store's
 * color (or the muted one), and that className is merged.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontList } from '@/features/storefront/components/ui/storefront-list';
import {
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontList', () => {
  it('is a bulleted list in the store text color by default', () => {
    render(
      <StorefrontList>
        <li>One</li>
      </StorefrontList>,
    );

    const list = screen.getByRole('list');
    expect(list.tagName).toBe('UL');
    expect(list.className).toContain('list-disc');
    expect(list.style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('is numbered with ordered', () => {
    render(
      <StorefrontList ordered>
        <li>One</li>
      </StorefrontList>,
    );

    const list = screen.getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(list.className).toContain('list-decimal');
  });

  it('has no markers and no indent when plain', () => {
    render(
      <StorefrontList plain>
        <li>One</li>
      </StorefrontList>,
    );

    const list = screen.getByRole('list');
    expect(list.className).toContain('list-none');
    expect(list.className).not.toContain('pl-5');
  });

  it('uses the muted color when muted', () => {
    const html = renderToStaticMarkup(
      <StorefrontList muted>
        <li>One</li>
      </StorefrontList>,
    );

    expect(html).toContain(`color:${STOREFRONT_MUTED_TEXT_COLOR}`);
  });

  it('merges className', () => {
    render(
      <StorefrontList className="mt-2">
        <li>One</li>
      </StorefrontList>,
    );

    expect(screen.getByRole('list').className).toContain('mt-2');
  });
});
