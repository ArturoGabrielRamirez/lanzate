/**
 * InstallAppButton Tests (Firefox on desktop)
 *
 * Firefox on desktop has no install flow: the item never shows, not even if an install event
 * were somehow dispatched. The platform is set before the hook loads.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { act, cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';

Object.defineProperty(window.navigator, 'userAgent', {
  value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0',
  configurable: true,
});
Object.defineProperty(window.navigator, 'platform', { value: 'Win32', configurable: true });
Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 0, configurable: true });

const { InstallAppButton } = await import('@/features/offline/components/install-app-button');
const { DropDrawer, DropDrawerContent } = await import('@/features/shadcn/components/ui/dropdrawer');

afterEach(cleanup);

describe('InstallAppButton on Firefox desktop', () => {
  it('renders nothing, with or without an install event', () => {
    render(
      <DropDrawer open>
        <DropDrawerContent>
          <InstallAppButton onShowIosInstructions={mock(() => {})} />
        </DropDrawerContent>
      </DropDrawer>,
    );
    expect(screen.queryByText('Instalar la app')).toBeNull();

    act(() => {
      window.dispatchEvent(new window.Event('beforeinstallprompt', { cancelable: true }));
    });

    expect(screen.queryByText('Instalar la app')).toBeNull();
  });
});
