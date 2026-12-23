/**
 * StorefrontCopyButton Tests
 *
 * Verifies the button copies its value, reports the result, shows the toast, flips its icon
 * once copied, renders nothing without a value, and is the store's outline button.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

const toastCalls: string[] = [];
mock.module('sonner', () => ({
  toast: { success: (message: string) => toastCalls.push(message), error: () => {} },
}));

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { StorefrontCopyButton } from '@/features/storefront/components/ui/storefront-copy-button';
import { STOREFRONT_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

const written: string[] = [];

beforeEach(() => {
  toastCalls.length = 0;
  written.length = 0;
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: { writeText: async (text: string) => void written.push(text) },
  });
});
afterEach(cleanup);

describe('StorefrontCopyButton', () => {
  it('copies the value and shows the toast', async () => {
    render(<StorefrontCopyButton value="ARR-ABCDEFGH" toastMessage="Code copied" aria-label="Copy code" />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));

    await waitFor(() => expect(written).toEqual(['ARR-ABCDEFGH']));
    expect(toastCalls).toEqual(['Code copied']);
  });

  it('reports whether the copy worked', async () => {
    const results: boolean[] = [];
    render(<StorefrontCopyButton value="ARR-1" onCopy={(ok) => results.push(ok)} aria-label="Copy code" />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));

    await waitFor(() => expect(results).toEqual([true]));
  });

  it('reports a failure when the clipboard is not available', async () => {
    Object.defineProperty(globalThis.navigator, 'clipboard', { configurable: true, value: undefined });
    const results: boolean[] = [];
    render(<StorefrontCopyButton value="ARR-1" onCopy={(ok) => results.push(ok)} aria-label="Copy code" />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));

    await waitFor(() => expect(results).toEqual([false]));
    expect(toastCalls).toEqual([]);
  });

  it('swaps its icon once copied', async () => {
    render(<StorefrontCopyButton value="ARR-1" aria-label="Copy code" />);
    const button = screen.getByRole('button', { name: 'Copy code' });
    const before = button.innerHTML;

    fireEvent.click(button);

    await waitFor(() => expect(button.innerHTML).not.toBe(before));
  });

  it('renders nothing without a value', () => {
    const { container } = render(<StorefrontCopyButton value="" aria-label="Copy code" />);

    expect(container.firstChild).toBeNull();
  });

  it('is the store outline button by default', () => {
    render(<StorefrontCopyButton value="ARR-1" aria-label="Copy code" />);

    const button = screen.getByRole('button', { name: 'Copy code' });
    expect(button.getAttribute('data-variant')).toBe('outline');
    expect(button.getAttribute('data-size')).toBe('icon-sm');
    expect(button.style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(button.getAttribute('type')).toBe('button');
  });
});
