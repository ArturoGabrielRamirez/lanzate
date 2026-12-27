/**
 * StorefrontCheckbox Tests
 *
 * Verifies the checkbox exposes its state, reports changes as booleans (Radix, not a DOM event),
 * paints with the store's primary color when checked, and respects disabled.
 */

import { describe, expect, it } from 'bun:test';

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontCheckbox } from '@/features/storefront/components/ui/storefront-checkbox';

describe('StorefrontCheckbox', () => {
  it('is an unchecked checkbox by default', () => {
    render(<StorefrontCheckbox aria-label="Order 0001" />);

    const checkbox = screen.getByRole('checkbox', { name: 'Order 0001' });
    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    expect(checkbox.getAttribute('data-slot')).toBe('storefront-checkbox');
  });

  it('reports the new value as a boolean when clicked', () => {
    const changes: unknown[] = [];
    render(<StorefrontCheckbox aria-label="Order 0001" checked={false} onCheckedChange={(value) => changes.push(value)} />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Order 0001' }));

    expect(changes).toEqual([true]);
  });

  it('shows the checked state', () => {
    render(<StorefrontCheckbox aria-label="Order 0001" checked onCheckedChange={() => {}} />);

    const checkbox = screen.getByRole('checkbox', { name: 'Order 0001' });
    expect(checkbox.getAttribute('aria-checked')).toBe('true');
    expect(checkbox.getAttribute('data-state')).toBe('checked');
  });

  it('paints the checked state with the store primary color, not the app one', () => {
    render(<StorefrontCheckbox aria-label="Order 0001" checked onCheckedChange={() => {}} />);

    const className = screen.getByRole('checkbox', { name: 'Order 0001' }).className;
    expect(className).toContain('data-[state=checked]:bg-[var(--sf-primary)]');
    expect(className).not.toContain('data-[state=checked]:bg-primary');
  });

  it('does not change when disabled', () => {
    const changes: unknown[] = [];
    render(<StorefrontCheckbox aria-label="Order 0001" disabled onCheckedChange={(value) => changes.push(value)} />);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Order 0001' }));

    expect(changes).toEqual([]);
  });
});
