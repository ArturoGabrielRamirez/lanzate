/**
 * StorefrontLabel Tests
 *
 * Verifies the label is associated with its field, takes the store's text color and lets style
 * override it.
 */

import { describe, expect, it } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontLabel } from '@/features/storefront/components/ui/storefront-label';
import { STOREFRONT_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

describe('StorefrontLabel', () => {
  it('is associated with its field and takes the store text color', () => {
    render(
      <>
        <StorefrontLabel htmlFor="email">Email</StorefrontLabel>
        <input id="email" />
      </>,
    );

    const label = screen.getByText('Email');
    expect(label.getAttribute('for')).toBe('email');
    expect(label.style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(screen.getByLabelText('Email').id).toBe('email');
  });

  it('lets style override the color', () => {
    render(<StorefrontLabel style={{ color: 'red' }}>Name</StorefrontLabel>);

    expect(screen.getByText('Name').style.color).toBe('red');
  });
});
