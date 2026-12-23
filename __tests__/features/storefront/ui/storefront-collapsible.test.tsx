/**
 * StorefrontCollapsible Tests
 *
 * Verifies the store's collapsible section opens and closes from its trigger and starts open or
 * closed as asked.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontCollapsible,
  StorefrontCollapsibleContent,
  StorefrontCollapsibleTrigger,
} from '@/features/storefront/components/ui/storefront-collapsible';

// Radix animates the content with requestAnimationFrame, which this test environment lacks
Object.assign(globalThis, {
  requestAnimationFrame: (callback: FrameRequestCallback) => setTimeout(() => callback(Date.now()), 0),
  cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
});

afterEach(cleanup);

function Sample({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <StorefrontCollapsible defaultOpen={defaultOpen}>
      <StorefrontCollapsibleTrigger>Color</StorefrontCollapsibleTrigger>
      <StorefrontCollapsibleContent>
        <span>Red</span>
      </StorefrontCollapsibleContent>
    </StorefrontCollapsible>
  );
}

describe('StorefrontCollapsible', () => {
  it('starts closed by default', () => {
    render(<Sample />);

    expect(screen.queryByText('Red')).toBeNull();
    expect(screen.getByRole('button', { name: 'Color' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('starts open when asked', () => {
    render(<Sample defaultOpen />);

    expect(screen.getByText('Red')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Color' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('opens and closes from its trigger', () => {
    render(<Sample />);
    const trigger = screen.getByRole('button', { name: 'Color' });

    fireEvent.click(trigger);
    expect(screen.getByText('Red')).toBeTruthy();

    fireEvent.click(trigger);
    expect(screen.queryByText('Red')).toBeNull();
  });
});
