/**
 * FloatingNavBar (mobile nav) — render smoke test
 *
 * Renders the Lanzate UI floating toolbar from a toolbar config: a named toolbar, each option as an
 * icon button with its accessible name and the `bottom-nav-item-${id}` DOM id the onboarding tour
 * targets, Navi last, and nothing while `isHidden` is set (the POS) or on desktop.
 */

import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import type { FloatingNavConfig } from '@/features/global/types/floating-nav.types';

const state: { isMobile: boolean; isHidden: boolean; config: FloatingNavConfig | null } = {
  isMobile: true,
  isHidden: false,
  config: null,
};

mock.module('@/features/global/hooks/use-mobile', () => ({
  useIsMobile: () => state.isMobile,
}));

mock.module('@/features/global/hooks/use-bottom-nav', () => ({
  useBottomNav: () => ({ toolbarConfig: state.config, isHidden: state.isHidden }),
}));

mock.module('@/features/ai-assistant/hooks/use-navi-panel', () => ({
  useNaviPanel: () => ({ isOpen: false, toggle: () => {} }),
}));

mock.module('@/features/ai-assistant/components/lanzatito-mascot/navi-mascot', () => ({
  NaviMascot: () => <span data-testid="navi" />,
}));

const config: FloatingNavConfig = {
  options: [
    { kind: 'link', id: 'dashboard', label: 'Inicio', icon: <svg />, href: '/dashboard', active: true },
    { kind: 'link', id: 'new-sale', label: 'Venta', icon: <svg />, href: '/new-sale', highlight: true },
    {
      kind: 'menu',
      id: 'profile',
      label: 'Perfil',
      icon: <svg />,
      entries: [{ kind: 'link', label: 'Mis pedidos', href: '/profile/my-orders' }],
    },
  ],
};

beforeEach(() => {
  state.isMobile = true;
  state.isHidden = false;
  state.config = config;
});

afterEach(cleanup);

async function renderBar() {
  const { FloatingNavBar } = await import('@/features/global/components/floating-nav/floating-nav-bar');
  return render(<FloatingNavBar />);
}

describe('FloatingNavBar', () => {
  it('renders a named toolbar with each option, Navi last', async () => {
    const { getByRole, getAllByRole } = await renderBar();

    expect(getByRole('toolbar', { name: 'Navegación principal' })).toBeTruthy();
    expect(getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Inicio',
      'Venta',
      'Perfil',
      'Navi',
    ]);
  });

  it('keeps the onboarding DOM ids and marks the current page', async () => {
    const { container } = await renderBar();

    expect(container.ownerDocument.getElementById('bottom-nav-item-new-sale')).toBeTruthy();
    expect(container.ownerDocument.getElementById('bottom-nav-item-profile')).toBeTruthy();
    expect(container.ownerDocument.getElementById('bottom-nav-item-dashboard')?.getAttribute('aria-current')).toBe('page');
  });

  it('renders nothing while hidden (POS) or on desktop', async () => {
    state.isHidden = true;
    const hidden = await renderBar();
    expect(hidden.queryByRole('toolbar')).toBeNull();
    hidden.unmount();

    state.isHidden = false;
    state.isMobile = false;
    const desktop = await renderBar();
    expect(desktop.queryByRole('toolbar')).toBeNull();
  });
});
