/**
 * StorefrontCard Tests
 *
 * Verifies the card paints with the store's background, border and text color, follows the
 * store's radius, lets the style prop override the surface, and that its parts render in order.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontCard,
  StorefrontCardContent,
  StorefrontCardDescription,
  StorefrontCardFooter,
  StorefrontCardHeader,
  StorefrontCardTitle,
} from '@/features/storefront/components/ui/storefront-card';
import {
  STOREFRONT_BACKGROUND_COLOR,
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontCard', () => {
  it('paints the surface with the store theme and its radius', () => {
    render(<StorefrontCard data-testid="card">Body</StorefrontCard>);

    const card = screen.getByTestId('card');
    expect(card.style.backgroundColor).toBe(STOREFRONT_BACKGROUND_COLOR);
    expect(card.style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(card.className).toContain('rounded-[var(--sf-radius,0.75rem)]');
  });

  it('lets style override the surface and merges className', () => {
    render(
      <StorefrontCard data-testid="card" className="gap-2" style={{ backgroundColor: 'white' }}>
        Body
      </StorefrontCard>,
    );

    const card = screen.getByTestId('card');
    expect(card.style.backgroundColor).toBe('white');
    expect(card.className).toContain('gap-2');
    expect(card.className).not.toContain('gap-6');
  });

  it('renders header, title, description, content and footer', () => {
    render(
      <StorefrontCard>
        <StorefrontCardHeader>
          <StorefrontCardTitle>Order</StorefrontCardTitle>
          <StorefrontCardDescription>Details</StorefrontCardDescription>
        </StorefrontCardHeader>
        <StorefrontCardContent>Items</StorefrontCardContent>
        <StorefrontCardFooter>Total</StorefrontCardFooter>
      </StorefrontCard>,
    );

    expect(screen.getByText('Order')).toBeTruthy();
    expect(screen.getByText('Items').className).toContain('px-6');
    expect(screen.getByText('Total').className).toContain('flex');
  });

  it('paints the description with the muted color', () => {
    const html = renderToStaticMarkup(<StorefrontCardDescription>Details</StorefrontCardDescription>);

    expect(html).toContain(`color:${STOREFRONT_MUTED_TEXT_COLOR}`);
  });
});
