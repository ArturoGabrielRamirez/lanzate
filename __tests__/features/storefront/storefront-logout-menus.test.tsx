/**
 * Storefront Logout Menus Tests
 *
 * The two account menus of the store (desktop dropdown and mobile drawer) close
 * only the session of the store: they call handleStoreLogoutAction (scope
 * local) and never handleLogoutAction (the panel one, global). The action is
 * mocked; nothing reaches Supabase.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

const handleStoreLogoutAction = mock(async () => ({ hasError: false, message: 'ok', payload: null }));
const handleLogoutAction = mock(async () => ({ hasError: false, message: 'ok', payload: null }));

mock.module('@/features/auth/actions', () =>
  mockBarrelExports('features/auth/actions/index.ts', { handleStoreLogoutAction, handleLogoutAction }),
);

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { StorefrontAccountMenu } from '@/features/storefront/components/storefront-account-menu';
import { StorefrontMobileMenu } from '@/features/storefront/components/storefront-mobile-menu';
import esMessages from '@/messages/es.json';

const LOGOUT_LABEL = esMessages.storefront.header.accountMenu.logout;

beforeEach(() => {
  handleStoreLogoutAction.mockClear();
  handleLogoutAction.mockClear();
});
afterEach(cleanup);

/** Radix opens its menus on pointer down on the trigger */
function openMenu(triggerName: string) {
  const trigger = screen.getByRole('button', { name: triggerName });
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
  fireEvent.click(trigger);
}

describe('StorefrontAccountMenu (desktop)', () => {
  it('log out calls handleStoreLogoutAction and not handleLogoutAction', async () => {
    render(<StorefrontAccountMenu subdomain="test" avatarUrl={null} accountInitial="A" />);

    openMenu(esMessages.storefront.header.accountMenu.title);
    const item = await screen.findByText(LOGOUT_LABEL);
    fireEvent.click(item);

    await waitFor(() => expect(handleStoreLogoutAction).toHaveBeenCalledTimes(1));
    expect(handleLogoutAction).not.toHaveBeenCalled();
    // Called with no arguments: the scope is decided on the server
    expect(handleStoreLogoutAction.mock.calls[0]).toEqual([]);
  });
});

describe('StorefrontMobileMenu (drawer)', () => {
  it('log out calls handleStoreLogoutAction and not handleLogoutAction', async () => {
    render(<StorefrontMobileMenu subdomain="test" isAuthenticated avatarUrl={null} accountInitial="A" />);

    openMenu(esMessages.storefront.header.mobileMenu.title);
    const item = await screen.findByText(LOGOUT_LABEL);
    fireEvent.click(item);

    await waitFor(() => expect(handleStoreLogoutAction).toHaveBeenCalledTimes(1));
    expect(handleLogoutAction).not.toHaveBeenCalled();
    expect(handleStoreLogoutAction.mock.calls[0]).toEqual([]);
  });

  it('a guest does not see the log out item', async () => {
    render(<StorefrontMobileMenu subdomain="test" isAuthenticated={false} />);

    openMenu(esMessages.storefront.header.mobileMenu.title);
    await screen.findByText(esMessages.storefront.header.mobileMenu.login);

    expect(screen.queryByText(LOGOUT_LABEL)).toBeNull();
    expect(handleStoreLogoutAction).not.toHaveBeenCalled();
  });
});
