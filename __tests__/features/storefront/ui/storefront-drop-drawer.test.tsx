/**
 * StorefrontDropDrawer Tests
 *
 * Verifies the store's bottom sheet of entries: it shows its title and entries, is painted with
 * the store's surface, runs an entry's action and closes after it, lets an entry be a link, keeps
 * a destructive entry red, and a disabled one does nothing.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontDropDrawer,
  StorefrontDropDrawerContent,
  StorefrontDropDrawerGroup,
  StorefrontDropDrawerItem,
  StorefrontDropDrawerLabel,
  StorefrontDropDrawerTrigger,
} from '@/features/storefront/components/ui/storefront-drop-drawer';

afterEach(cleanup);

function Sample({
  onOpenChange,
  onLogout,
  disabled,
}: {
  onOpenChange?: (open: boolean) => void;
  onLogout?: () => void;
  disabled?: boolean;
}) {
  return (
    <StorefrontDropDrawer open onOpenChange={onOpenChange}>
      <StorefrontDropDrawerTrigger>Menu</StorefrontDropDrawerTrigger>
      <StorefrontDropDrawerContent>
        <StorefrontDropDrawerLabel>Navigation</StorefrontDropDrawerLabel>
        <StorefrontDropDrawerGroup>
          <StorefrontDropDrawerItem asChild>
            <a href="https://example.com/orders">My orders</a>
          </StorefrontDropDrawerItem>
          <StorefrontDropDrawerItem variant="destructive" disabled={disabled} onClick={onLogout}>
            Log out
          </StorefrontDropDrawerItem>
        </StorefrontDropDrawerGroup>
      </StorefrontDropDrawerContent>
    </StorefrontDropDrawer>
  );
}

describe('StorefrontDropDrawer', () => {
  it('shows its title and entries', () => {
    render(<Sample />);

    expect(screen.getByRole('dialog', { name: 'Navigation' })).toBeTruthy();
    expect(screen.getByRole('group')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'My orders' })).toBeTruthy();
    expect(screen.getByText('Log out')).toBeTruthy();
  });

  it('is painted with the store surface, not the app card', () => {
    render(<Sample />);

    const className = (document.querySelector('[data-slot="storefront-drop-drawer-content"]') as HTMLElement).className;
    expect(className).toContain('bg-[var(--sf-bg)]');
    expect(className).toContain('text-[var(--sf-text)]');
    expect(className).not.toContain('bg-card');
  });

  it('lets an entry be a link and keeps its address', () => {
    render(<Sample />);

    const link = screen.getByRole('link', { name: 'My orders' });
    expect(link.getAttribute('href')).toBe('https://example.com/orders');
    expect(link.getAttribute('data-slot')).toBe('storefront-drop-drawer-item');
  });

  it('runs the action of an entry and closes the sheet', async () => {
    const changes: boolean[] = [];
    let logouts = 0;
    render(<Sample onOpenChange={(value) => changes.push(value)} onLogout={() => (logouts += 1)} />);

    fireEvent.click(screen.getByText('Log out'));

    await waitFor(() => expect(logouts).toBe(1));
    await waitFor(() => expect(changes).toEqual([false]));
  });

  it('keeps a destructive entry red', () => {
    render(<Sample />);

    const logout = screen.getByText('Log out');
    expect(logout.getAttribute('data-variant')).toBe('destructive');
    expect(logout.className).toContain('text-destructive');
  });

  it('does nothing when an entry is disabled', () => {
    let logouts = 0;
    render(<Sample disabled onLogout={() => (logouts += 1)} />);

    const logout = screen.getByText('Log out');
    expect(logout.getAttribute('aria-disabled')).toBe('true');
    expect(logout.className).toContain('pointer-events-none');
    expect(logouts).toBe(0);
  });

  it('draws the entries divided by the store hairline', () => {
    render(<Sample />);

    const item = screen.getByRole('link', { name: 'My orders' });
    expect(item.className).toContain('border-b');
    expect(item.className).not.toContain('border-border');
  });
});
