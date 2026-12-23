/**
 * StorefrontSelectableCard Tests
 *
 * Verifies the row a buyer picks from: it is a toggle button (focus, click, Enter, Space,
 * aria-pressed), it paints the selected state with the store's primary color, a disabled one
 * does nothing, and a non-interactive one is a plain card.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontSelectableCard } from '@/features/storefront/components/ui/storefront-selectable-card';
import {
  STOREFRONT_BACKGROUND_COLOR,
  STOREFRONT_PRIMARY_COLOR,
  STOREFRONT_SELECTED_FILL_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontSelectableCard', () => {
  it('is a focusable toggle button, not pressed by default', () => {
    render(<StorefrontSelectableCard>Main branch</StorefrontSelectableCard>);

    const card = screen.getByRole('button', { name: 'Main branch' });
    expect(card.getAttribute('aria-pressed')).toBe('false');
    expect(card.getAttribute('tabindex')).toBe('0');
    expect(card.style.backgroundColor).toBe(STOREFRONT_BACKGROUND_COLOR);
  });

  it('calls onClick when clicked', () => {
    let clicks = 0;
    render(<StorefrontSelectableCard onClick={() => (clicks += 1)}>Cash</StorefrontSelectableCard>);

    fireEvent.click(screen.getByRole('button', { name: 'Cash' }));

    expect(clicks).toBe(1);
  });

  it.each(['Enter', ' '])('answers to the %j key like a click', (key) => {
    let clicks = 0;
    render(<StorefrontSelectableCard onClick={() => (clicks += 1)}>Cash</StorefrontSelectableCard>);

    fireEvent.keyDown(screen.getByRole('button', { name: 'Cash' }), { key });

    expect(clicks).toBe(1);
  });

  it('does not steal the keys of a control inside it', () => {
    let clicks = 0;
    render(
      <StorefrontSelectableCard onClick={() => (clicks += 1)}>
        <input aria-label="inner" />
      </StorefrontSelectableCard>,
    );

    fireEvent.keyDown(screen.getByLabelText('inner'), { key: 'Enter' });

    expect(clicks).toBe(0);
  });

  it('paints the selected state with the store primary color', () => {
    render(<StorefrontSelectableCard selected>Transfer</StorefrontSelectableCard>);
    const html = renderToStaticMarkup(<StorefrontSelectableCard selected>Transfer</StorefrontSelectableCard>);

    const card = screen.getByRole('button', { name: 'Transfer' });
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(card.getAttribute('data-selected')).toBe('true');
    expect(card.style.borderColor).toBe(STOREFRONT_PRIMARY_COLOR);
    expect(html).toContain(`background-color:${STOREFRONT_SELECTED_FILL_COLOR}`);
  });

  it('does nothing when disabled and cannot be focused', () => {
    let clicks = 0;
    render(
      <StorefrontSelectableCard disabled onClick={() => (clicks += 1)}>
        Branch without stock
      </StorefrontSelectableCard>,
    );

    const card = screen.getByRole('button', { name: 'Branch without stock' });
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });

    expect(clicks).toBe(0);
    expect(card.getAttribute('aria-disabled')).toBe('true');
    expect(card.getAttribute('tabindex')).toBeNull();
    expect(card.className).toContain('opacity-50');
  });

  it('is a plain card, not a button, when it is not interactive', () => {
    render(
      <StorefrontSelectableCard interactive={false} data-testid="row">
        Order 0001
      </StorefrontSelectableCard>,
    );

    const row = screen.getByTestId('row');
    expect(screen.queryByRole('button')).toBeNull();
    expect(row.getAttribute('tabindex')).toBeNull();
    expect(row.getAttribute('aria-pressed')).toBeNull();
  });

  it('follows the store radius and merges className and style', () => {
    render(
      <StorefrontSelectableCard className="relative" style={{ backgroundColor: 'white' }}>
        Row
      </StorefrontSelectableCard>,
    );

    const card = screen.getByRole('button', { name: 'Row' });
    expect(card.className).toContain('rounded-[var(--sf-radius,0.75rem)]');
    expect(card.className).toContain('relative');
    expect(card.style.backgroundColor).toBe('white');
  });
});
