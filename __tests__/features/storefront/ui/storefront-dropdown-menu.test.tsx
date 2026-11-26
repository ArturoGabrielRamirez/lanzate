/**
 * StorefrontDropdownMenu Tests
 *
 * Verifies the store's menu lists its entries, is painted with the store's surface, highlights
 * its entries with the store's fill (not the app's accent), keeps a destructive entry red, and
 * runs the entry's action.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontDropdownMenu,
  StorefrontDropdownMenuContent,
  StorefrontDropdownMenuItem,
  StorefrontDropdownMenuSeparator,
  StorefrontDropdownMenuTrigger,
} from '@/features/storefront/components/ui/storefront-dropdown-menu';

afterEach(cleanup);

function Sample({ onLogout }: { onLogout?: () => void }) {
  return (
    <StorefrontDropdownMenu open>
      <StorefrontDropdownMenuTrigger asChild>
        <button>Account</button>
      </StorefrontDropdownMenuTrigger>
      <StorefrontDropdownMenuContent>
        <StorefrontDropdownMenuItem>My orders</StorefrontDropdownMenuItem>
        <StorefrontDropdownMenuSeparator />
        <StorefrontDropdownMenuItem variant="destructive" onClick={onLogout}>
          Log out
        </StorefrontDropdownMenuItem>
      </StorefrontDropdownMenuContent>
    </StorefrontDropdownMenu>
  );
}

describe('StorefrontDropdownMenu', () => {
  it('lists its entries as menu items', () => {
    render(<Sample />);

    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['My orders', 'Log out']);
  });

  it('is painted with the store surface and border, not the app popover', () => {
    render(<Sample />);

    const className = screen.getByRole('menu').className;
    expect(className).toContain('bg-[var(--sf-bg)]');
    expect(className).toContain('text-[var(--sf-text)]');
    expect(className).toContain('border-[color:color-mix(in_srgb,var(--sf-text)_12%,transparent)]');
    expect(className).not.toContain('bg-popover');
  });

  it('highlights a normal entry with the store fill, not the app accent', () => {
    render(<Sample />);

    const className = screen.getAllByRole('menuitem')[0].className;
    expect(className).toContain('data-[variant=default]:focus:bg-[color-mix(in_srgb,var(--sf-text)_8%,transparent)]');
  });

  it('keeps a destructive entry red', () => {
    render(<Sample />);

    const logout = screen.getByRole('menuitem', { name: 'Log out' });
    expect(logout.getAttribute('data-variant')).toBe('destructive');
    expect(logout.className).toContain('data-[variant=destructive]:text-destructive');
  });

  it('draws the divider with the store hairline', () => {
    render(<Sample />);

    const separator = document.querySelector('[data-slot="storefront-dropdown-menu-separator"]') as HTMLElement;
    expect(separator.className).toContain('bg-[color-mix(in_srgb,var(--sf-text)_12%,transparent)]');
  });

  it('runs the action of the entry', async () => {
    let logouts = 0;
    render(<Sample onLogout={() => (logouts += 1)} />);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));

    await waitFor(() => expect(logouts).toBe(1));
  });
});
