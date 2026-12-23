/**
 * StorefrontSkeleton Tests
 *
 * Verifies the placeholder pulses, is tinted with the store's text color and takes the size the
 * caller gives it through className.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render } from '@/__tests__/helpers/render-with-intl';
import { StorefrontSkeleton } from '@/features/storefront/components/ui/storefront-skeleton';
import { STOREFRONT_SOFT_FILL_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontSkeleton', () => {
  it('pulses', () => {
    const { container } = render(<StorefrontSkeleton />);

    expect((container.firstElementChild as HTMLElement).className).toContain('animate-pulse');
  });

  it('is tinted with the store text color', () => {
    const html = renderToStaticMarkup(<StorefrontSkeleton />);

    expect(html).toContain(`background-color:${STOREFRONT_SOFT_FILL_COLOR}`);
  });

  it('takes its size from className', () => {
    const { container } = render(<StorefrontSkeleton className="h-14 w-full" />);

    const skeleton = container.firstElementChild as HTMLElement;
    expect(skeleton.className).toContain('h-14');
    expect(skeleton.className).toContain('w-full');
  });
});
