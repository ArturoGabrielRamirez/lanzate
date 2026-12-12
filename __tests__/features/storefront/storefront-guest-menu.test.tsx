/**
 * Storefront Guest Menu Tests
 *
 * The signed-out account control of the store header (wide screens): a round
 * button named "Mi cuenta" that opens a menu with a single "Iniciar sesión"
 * link to the login page. It never offers "Cerrar sesión".
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontGuestMenu } from '@/features/storefront/components/storefront-guest-menu';
import esMessages from '@/messages/es.json';

const { title, login, logout } = esMessages.storefront.header.accountMenu;

afterEach(cleanup);

/** Radix opens its menus on pointer down on the trigger */
function openMenu() {
  const trigger = screen.getByRole('button', { name: title });
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
  fireEvent.click(trigger);
}

describe('StorefrontGuestMenu', () => {
  it('the button is named "Mi cuenta" and the menu starts closed', () => {
    render(<StorefrontGuestMenu />);

    expect(title).toBe('Mi cuenta');
    expect(screen.getByRole('button', { name: 'Mi cuenta' })).toBeTruthy();
    expect(screen.queryByText(login)).toBeNull();
  });

  it('opening it shows "Iniciar sesión" as a link to the login page', async () => {
    render(<StorefrontGuestMenu />);

    openMenu();
    const text = await screen.findByText(login);
    const link = text.closest('a');

    expect(login).toBe('Iniciar sesión');
    expect(link).not.toBeNull();
    const href = link?.getAttribute('href') ?? '';
    expect(href.includes('/login') || href.includes('/auth/store-session/start')).toBe(true);
  });

  it('does not offer "Cerrar sesión"', async () => {
    render(<StorefrontGuestMenu />);

    openMenu();
    await screen.findByText(login);

    expect(screen.queryByText(logout)).toBeNull();
  });
});
